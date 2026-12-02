export interface AndroidBlueprintFile {
  id: string;
  filename: string;
  path: string;
  phase: string;
  summary: string;
  code: string;
}

export const ANDROID_BLUEPRINT_FILES: AndroidBlueprintFile[] = [
  {
    id: 'hires-plugin',
    filename: 'HiResAudioPlugin.kt',
    path: 'android-tv/app/src/main/java/com/foliamajor/tv/HiResAudioPlugin.kt',
    phase: '阶段四 · Media3 Hi-Res 源码透传桥接',
    summary: '使用 AndroidX Media3 ExoPlayer + DefaultAudioSink 浮点 PCM / HDMI eARC 透传，绕过 WebView 48kHz 限制，并以 30Hz 高频同步播放进度给逐字歌词。',
    code: `package com.foliamajor.tv

import android.os.Handler
import android.os.Looper
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.audio.AudioCapabilities
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "HiResAudioPlugin")
class HiResAudioPlugin : Plugin() {
    private var player: ExoPlayer? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private val tickRunnable = object : Runnable {
        override fun run() {
            player?.let { p ->
                if (p.isPlaying) {
                    val payload = JSObject().apply {
                        put("currentTime", p.currentPosition / 1000.0)
                        put("duration", (p.duration.coerceAtLeast(0L)) / 1000.0)
                    }
                    notifyListeners("timeUpdate", payload)
                }
            }
            mainHandler.postDelayed(this, 33L)
        }
    }

    override fun load() {
        mainHandler.post { initExoPlayer() }
    }

    private fun initExoPlayer() {
        val renderersFactory = object : DefaultRenderersFactory(context) {
            override fun buildAudioSink(
                context: android.content.Context,
                enableFloatOutput: Boolean,
                enableAudioTrackPlaybackParams: Boolean
            ): AudioSink {
                return DefaultAudioSink.Builder(context)
                    .setAudioCapabilities(AudioCapabilities.getCapabilities(context))
                    .setEnableFloatOutput(true) // 启用 24bit/32bit 浮点高采样率 PCM
                    .setEnableAudioTrackPlaybackParams(true)
                    .build()
            }
        }

        val audioAttrs = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        player = ExoPlayer.Builder(context, renderersFactory)
            .setAudioAttributes(audioAttrs, true)
            .setHandleAudioBecomingNoisy(true)
            .build()

        player?.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(state: Int) {
                if (state == Player.STATE_ENDED) {
                    notifyListeners("trackEnded", JSObject())
                }
            }
        })
        mainHandler.post(tickRunnable)
    }

    @PluginMethod
    fun play(call: PluginCall) {
        val url = call.getString("url") ?: return call.reject("Missing audio url")
        mainHandler.post {
            player?.apply {
                setMediaItem(MediaItem.fromUri(url))
                prepare()
                playWhenReady = true
            }
            call.resolve(JSObject().put("passthrough", true))
        }
    }

    @PluginMethod
    fun pause(call: PluginCall) {
        mainHandler.post {
            player?.pause()
            call.resolve()
        }
    }

    @PluginMethod
    fun seek(call: PluginCall) {
        val sec = call.getDouble("seconds") ?: 0.0
        mainHandler.post {
            player?.seekTo((sec * 1000.0).toLong())
            call.resolve()
        }
    }
}`,
  },
  {
    id: 'manifest',
    filename: 'AndroidManifest.xml',
    path: 'android-tv/AndroidManifest.xml',
    phase: '阶段四 · Android TV Leanback 与存储权限',
    summary: '声明 LEANBACK_LAUNCHER 桌面入口、无触摸屏要求（touchscreen=false）、Android 5~14 USB/外部存储权限及内置 Node 前台服务。',
    code: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.foliamajor.tv">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
    <!-- 兼容 Android 5.0 ~ 12 外置 U盘 / 硬盘读取 -->
    <uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
    <!-- 兼容 Android 13 ~ 14 细粒度音频权限 -->
    <uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />

    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
    <uses-feature android:name="android.software.leanback" android:required="true" />

    <application
        android:name=".FoliaTvApplication"
        android:banner="@drawable/tv_banner"
        android:icon="@mipmap/ic_launcher"
        android:label="Folia-Major TV"
        android:usesCleartextTraffic="true"
        android:theme="@style/Theme.Leanback">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTask"
            android:screenOrientation="landscape">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
            </intent-filter>
        </activity>

        <service
            android:name=".NodeForegroundService"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />
    </application>
</manifest>`,
  },
  {
    id: 'gradle',
    filename: 'build.gradle',
    path: 'android-tv/app/build.gradle',
    phase: '阶段五 · Android 5.0+ 双变体与 32/64 位分包',
    summary: 'minSdkVersion 21 兼容老电视，配置 armeabi-v7a + arm64-v8a 分包，并提供 standard (系统 WebView) 与 legacyGecko (内置 GeckoView) 双构建变体。',
    code: `android {
    namespace "com.foliamajor.tv"
    compileSdk 34

    defaultConfig {
        applicationId "com.foliamajor.tv"
        minSdk 21
        targetSdk 34
        versionCode 100
        versionName "1.0.0-ultimate"
        multiDexEnabled true
    }

    splits {
        abi {
            enable true
            reset()
            include "armeabi-v7a", "arm64-v8a"
            universalApk true
        }
    }

    flavorDimensions += "engine"
    productFlavors {
        standard {
            dimension "engine"
            applicationIdSuffix ".std"
        }
        legacyGecko {
            dimension "engine"
            applicationIdSuffix ".gecko"
        }
    }
}

dependencies {
    implementation "androidx.media3:media3-exoplayer:1.4.1"
    implementation "androidx.media3:media3-session:1.4.1"
    implementation "androidx.leanback:leanback:1.0.0"
    legacyGeckoImplementation "org.mozilla.geckoview:geckoview-arm64-v8a:128.0.20240704121409"
}`,
  },
  {
    id: 'main-activity',
    filename: 'MainActivity.kt',
    path: 'android-tv/app/src/main/java/com/foliamajor/tv/MainActivity.kt',
    phase: '阶段五 · 实体遥控器按键拦截与桥接',
    summary: '拦截遥控器 KEYCODE_MEDIA_PLAY_PAUSE、NEXT、DPAD_* 与 BACK 实体按键，精准派发至前端空间导航引擎与 ExoPlayer。',
    code: `package com.foliamajor.tv

import android.content.Intent
import android.os.Bundle
import android.view.KeyEvent
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(HiResAudioPlugin::class.java)
        super.onCreate(savedInstanceState)
        startForegroundService(Intent(this, NodeForegroundService::class.java))
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        val mapped = when (keyCode) {
            KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE -> "MediaPlayPause"
            KeyEvent.KEYCODE_MEDIA_NEXT -> "MediaTrackNext"
            KeyEvent.KEYCODE_MEDIA_PREVIOUS -> "MediaTrackPrevious"
            KeyEvent.KEYCODE_DPAD_UP -> "ArrowUp"
            KeyEvent.KEYCODE_DPAD_DOWN -> "ArrowDown"
            KeyEvent.KEYCODE_DPAD_LEFT -> "ArrowLeft"
            KeyEvent.KEYCODE_DPAD_RIGHT -> "ArrowRight"
            KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER -> "Enter"
            KeyEvent.KEYCODE_MENU -> "m"
            KeyEvent.KEYCODE_BACK -> "Escape"
            else -> null
        }

        if (mapped != null) {
            bridge?.webView?.evaluateJavascript(
                "window.dispatchEvent(new KeyboardEvent('keydown', { key: '$mapped', bubbles: true }));",
                null
            )
            return true
        }
        return super.onKeyDown(keyCode, event)
    }
}`,
  },
  {
    id: 'node-service',
    filename: 'NodeForegroundService.kt',
    path: 'android-tv/app/src/main/java/com/foliamajor/tv/NodeForegroundService.kt',
    phase: '阶段四 · 内置 Node.js 后端前台守护服务',
    summary: '在 APK 启动时作为 ForegroundService 静默拉起单文件打包的 Node.js 后端，监听 0.0.0.0:3000 提供局域网 /remote 协同与多平台接口代理。',
    code: `package com.foliamajor.tv

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class NodeForegroundService : Service() {
    private var nodeThread: Thread? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Folia-Major TV 音频与遥控服务运行中")
            .setContentText("局域网控制端监听于端口 3000")
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setOngoing(true)
            .build()
        startForeground(1001, notification)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (nodeThread == null) {
            nodeThread = Thread {
                // 调用 nodejs-mobile JNI 入口启动 esbuild 打包后的 server.bundle.cjs
                startEmbeddedNodeServer(filesDir.absolutePath + "/nodejs-project/server.bundle.cjs")
            }.apply { start() }
        }
        return START_STICKY
    }

    private external fun startEmbeddedNodeServer(scriptPath: String)

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Folia-Major TV 本地服务",
                NotificationManager.IMPORTANCE_LOW
            )
            getSystemService(NotificationManager::class.java)?.createNotificationChannel(channel)
        }
    }

    companion object {
        const val CHANNEL_ID = "folia_major_node_service"
    }
}`,
  },
];

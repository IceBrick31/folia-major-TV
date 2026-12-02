package com.foliamajor.tv

import android.annotation.SuppressLint
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var exoPlayer: ExoPlayer? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        enterFullscreenTvMode()

        initHiResExoPlayer()

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(0xFF090A0F.toInt())
            isFocusable = true
            isFocusableInTouchMode = true
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = true
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                useWideViewPort = true
                loadWithOverviewMode = true
                cacheMode = WebSettings.LOAD_DEFAULT
            }

            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    val uri = request?.url ?: return null
                    return assetLoader.shouldInterceptRequest(uri)
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    // Inject Capacitor-compatible JS bridge for native Media3 Hi-Res Audio
                    view?.evaluateJavascript(
                        """
                        window.Capacitor = window.Capacitor || { Plugins: {} };
                        window.Capacitor.Plugins = window.Capacitor.Plugins || {};
                        window.Capacitor.Plugins.HiResAudioPlugin = {
                          play: function(opts) {
                            window.AndroidHiResBridge.play(opts.url || '', !!opts.passthrough);
                            return Promise.resolve({ passthrough: !!opts.passthrough });
                          },
                          pause: function() {
                            window.AndroidHiResBridge.pause();
                            return Promise.resolve();
                          },
                          seek: function(opts) {
                            window.AndroidHiResBridge.seek(Number(opts.seconds || 0));
                            return Promise.resolve();
                          },
                          setVolume: function(opts) {
                            window.AndroidHiResBridge.setVolume(Number(opts.volume || 0.8));
                            return Promise.resolve();
                          }
                        };
                        """.trimIndent(),
                        null
                    )
                }
            }

            addJavascriptInterface(HiResJsBridge(), "AndroidHiResBridge")
        }

        setContentView(webView)
        webView.requestFocus()

        // Load bundled standalone Folia-Major TV bundle directly from APK assets
        val customServerUrl = intent?.getStringExtra("server_url")
        val entryUrl = if (!customServerUrl.isNullOrBlank()) {
            customServerUrl
        } else {
            "https://appassets.androidplatform.net/index.html"
        }
        webView.loadUrl(entryUrl)
    }

    private fun initHiResExoPlayer() {
        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        exoPlayer = ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, true)
            .setHandleAudioBecomingNoisy(true)
            .build()
    }

    private fun enterFullscreenTvMode() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.hide(WindowInsetsCompat.Type.systemBars())
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE

        @Suppress("DEPRECATION")
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                )
        }
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_BACK && ::webView.isInitialized) {
            // Forward TV Back button to Folia-Major TV Escape handler (exits immersive PV / closes QR)
            webView.evaluateJavascript(
                "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));",
                null
            )
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onDestroy() {
        exoPlayer?.release()
        exoPlayer = null
        if (::webView.isInitialized) {
            webView.destroy()
        }
        super.onDestroy()
    }

    inner class HiResJsBridge {
        @JavascriptInterface
        fun play(url: String, passthrough: Boolean) {
            if (url.isBlank()) return
            runOnUiThread {
                val player = exoPlayer ?: return@runOnUiThread
                val mediaItem = MediaItem.fromUri(Uri.parse(url))
                player.setMediaItem(mediaItem)
                player.prepare()
                player.playWhenReady = true
            }
        }

        @JavascriptInterface
        fun pause() {
            runOnUiThread {
                exoPlayer?.playWhenReady = false
            }
        }

        @JavascriptInterface
        fun seek(seconds: Double) {
            runOnUiThread {
                exoPlayer?.seekTo((seconds * 1000.0).toLong().coerceAtLeast(0L))
            }
        }

        @JavascriptInterface
        fun setVolume(volume: Double) {
            runOnUiThread {
                exoPlayer?.volume = volume.toFloat().coerceIn(0f, 1f)
            }
        }
    }
}

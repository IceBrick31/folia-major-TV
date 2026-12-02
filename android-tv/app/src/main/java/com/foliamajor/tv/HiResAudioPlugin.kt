package com.foliamajor.tv

import android.content.Context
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
                context: Context,
                enableFloatOutput: Boolean,
                enableAudioTrackPlaybackParams: Boolean
            ): AudioSink {
                return DefaultAudioSink.Builder(context)
                    .setAudioCapabilities(AudioCapabilities.getCapabilities(context))
                    .setEnableFloatOutput(true)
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

    @PluginMethod
    fun setVolume(call: PluginCall) {
        val vol = (call.getDouble("volume") ?: 1.0).toFloat().coerceIn(0f, 1f)
        mainHandler.post {
            player?.volume = vol
            call.resolve()
        }
    }

    override fun handleOnDestroy() {
        mainHandler.removeCallbacks(tickRunnable)
        player?.release()
        player = null
        super.handleOnDestroy()
    }
}

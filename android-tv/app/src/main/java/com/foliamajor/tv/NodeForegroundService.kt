package com.foliamajor.tv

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
}

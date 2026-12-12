package org.elsewhere.shared;

import android.app.Activity;
import android.content.res.AssetManager;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;

/**
 * Hosts the bundled web game on a loopback HTTP server and shows it in a WebView.
 * Using a local server (rather than file://) keeps fonts, scripts and storage
 * behaving the same on Android 4 as on modern devices.
 */
public class MainActivity extends Activity {
    private WebView web;
    private ServerSocket server;
    private volatile boolean running = true;
    private int port;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                WindowManager.LayoutParams.FLAG_FULLSCREEN);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        web.setBackgroundColor(0xFF0B090D);
        setContentView(web);

        try {
            startServer();
            web.loadUrl("http://127.0.0.1:" + port + "/index.html");
        } catch (Exception e) {
            web.loadUrl("file:///android_asset/index.html");
        }
    }

    private void startServer() throws IOException {
        server = new ServerSocket(0, 16, InetAddress.getByName("127.0.0.1"));
        port = server.getLocalPort();
        Thread t = new Thread(new Runnable() {
            public void run() {
                while (running) {
                    Socket sock = null;
                    try {
                        sock = server.accept();
                        serve(sock);
                    } catch (Exception e) {
                        // keep serving; a failed request must not kill the app
                    } finally {
                        if (sock != null) {
                            try {
                                sock.close();
                            } catch (Exception ignored) {
                            }
                        }
                    }
                }
            }
        });
        t.setDaemon(true);
        t.start();
    }

    private void serve(Socket sock) throws IOException {
        sock.setSoTimeout(5000);
        BufferedReader in = new BufferedReader(
                new InputStreamReader(sock.getInputStream(), "ISO-8859-1"));
        String request = in.readLine();
        if (request == null) return;
        String path = "/index.html";
        int first = request.indexOf(' ');
        if (first > 0) {
            int second = request.indexOf(' ', first + 1);
            path = request.substring(first + 1, second > 0 ? second : request.length());
        }
        String header;
        while ((header = in.readLine()) != null && header.length() > 0) {
            // drain headers
        }
        int q = path.indexOf('?');
        if (q >= 0) path = path.substring(0, q);
        if (path.length() == 0 || path.equals("/")) path = "/index.html";
        if (path.startsWith("/")) path = path.substring(1);

        byte[] body = readAsset(path);
        OutputStream out = sock.getOutputStream();
        if (body == null) {
            byte[] msg = ("Not found: " + path).getBytes("UTF-8");
            out.write(("HTTP/1.1 404 Not Found\r\nContent-Type: text/plain; charset=utf-8\r\n"
                    + "Content-Length: " + msg.length + "\r\nConnection: close\r\n\r\n").getBytes("ISO-8859-1"));
            out.write(msg);
        } else {
            out.write(("HTTP/1.1 200 OK\r\nContent-Type: " + mime(path)
                    + "\r\nContent-Length: " + body.length
                    + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n").getBytes("ISO-8859-1"));
            out.write(body);
        }
        out.flush();
    }

    private byte[] readAsset(String path) {
        try {
            AssetManager assets = getAssets();
            InputStream is = assets.open(path);
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
            is.close();
            return bos.toByteArray();
        } catch (Exception e) {
            return null;
        }
    }

    private String mime(String p) {
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        running = false;
        try {
            if (server != null) server.close();
        } catch (Exception ignored) {
        }
        if (web != null) web.destroy();
        super.onDestroy();
    }
}

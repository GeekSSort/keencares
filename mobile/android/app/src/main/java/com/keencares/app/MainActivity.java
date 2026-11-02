package com.keencares.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {

    // false until the admin has painted (or 4 s have passed): the splash screen stays up that long instead of showing a blank page
    private volatile boolean ready = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(() -> !ready);
        new Handler(Looper.getMainLooper()).postDelayed(() -> ready = true, 4000);
        super.onCreate(savedInstanceState);
        getBridge().setWebViewClient(
            new BridgeWebViewClient(getBridge()) {
                @Override
                public void onPageFinished(WebView view, String url) {
                    super.onPageFinished(view, url);
                    ready = true;
                }
            }
        );
        // feels like an app, not a web page: no stretch glow at the edges, and the phone's font size does not resize the admin
        WebView web = getBridge().getWebView();
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.getSettings().setTextZoom(100);
        openShortcut(getIntent());
        // The web view ignores window.print(). The receipt and label pages call this instead (see renderPrint in lib/print.ts):
        // it hands the page to Android's print dialog, which lists the wifi printers the phone can see.
        getBridge().getWebView().addJavascriptInterface(
            new Object() {
                @JavascriptInterface
                public void print() {
                    runOnUiThread(() -> {
                        PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                        WebView w = getBridge().getWebView();
                        pm.print("KeenCares", w.createPrintDocumentAdapter("KeenCares"), new PrintAttributes.Builder().build());
                    });
                }
            },
            "KcPrint"
        );
        // The phone's Back button goes back one page in the shop, and only leaves the app from the first page.
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        WebView webView = getBridge().getWebView();
                        if (webView.canGoBack()) webView.goBack();
                        else finish();
                    }
                }
            );
    }

    // a launcher shortcut (long-press the icon) carries the admin page to open: Counter, Orders, Inventory, Today
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openShortcut(intent);
    }

    private void openShortcut(Intent intent) {
        String path = intent == null ? null : intent.getStringExtra("kc_path");
        if (path == null) return;
        intent.removeExtra("kc_path");
        Uri base = Uri.parse(getBridge().getServerUrl());
        getBridge().getWebView().loadUrl(base.getScheme() + "://" + base.getAuthority() + path);
    }
}

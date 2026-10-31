package com.keencares.app;

import android.content.Context;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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
}

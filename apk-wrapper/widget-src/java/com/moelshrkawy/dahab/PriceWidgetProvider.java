package com.moelshrkawy.dahab;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Home-screen widget: 21k gold (EGP/gram) + USD/EGP.
 * Sources are the same public ones the PWA uses:
 *  - https://api.gold-api.com/price/XAU        (ounce, USD)
 *  - https://open.er-api.com/v6/latest/USD     (rates.EGP)
 * karat21 = ounceUsd * usdEgp / 31.1034768 * 21/24
 * Updates via updatePeriodMillis (30 min, the Android minimum) and on tap.
 * Last good values are cached so the widget never goes blank offline.
 */
public class PriceWidgetProvider extends AppWidgetProvider {

    private static final String PREFS = "price_widget";
    public static final String ACTION_REFRESH = "com.moelshrkawy.dahab.WIDGET_REFRESH";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context, manager, ids);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (ACTION_REFRESH.equals(intent.getAction())) {
            AppWidgetManager manager = AppWidgetManager.getInstance(context);
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, PriceWidgetProvider.class));
            if (ids.length > 0) refresh(context, manager, ids);
        }
    }

    private void refresh(Context context, AppWidgetManager manager, int[] ids) {
        // Show cached values immediately, then fetch fresh ones off-thread.
        render(context, manager, ids, null, null, null);
        final PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                double ounce = new JSONObject(fetch("https://api.gold-api.com/price/XAU"))
                        .getDouble("price");
                double usdEgp = new JSONObject(fetch("https://open.er-api.com/v6/latest/USD"))
                        .getJSONObject("rates").getDouble("EGP");
                double karat21 = ounce * usdEgp / 31.1034768 * 21.0 / 24.0;
                String time = new SimpleDateFormat("HH:mm", Locale.US).format(new Date());
                SharedPreferences.Editor e = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit();
                e.putString("karat21", format(karat21, 0));
                e.putString("usd", format(usdEgp, 2));
                e.putString("time", time);
                e.apply();
                render(context, manager, ids, format(karat21, 0), format(usdEgp, 2), time);
            } catch (Exception ignored) {
                // Keep cached values already rendered.
            } finally {
                pending.finish();
            }
        }).start();
    }

    private void render(Context context, AppWidgetManager manager, int[] ids,
                        String karat21, String usd, String time) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (karat21 == null) karat21 = p.getString("karat21", "—");
        if (usd == null) usd = p.getString("usd", "—");
        if (time == null) time = p.getString("time", "");
        for (int id : ids) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_price);
            views.setTextViewText(R.id.widget_karat21, "عيار 21: " + karat21 + " ج/جم");
            views.setTextViewText(R.id.widget_usd, "الدولار: " + usd + " ج");
            views.setTextViewText(R.id.widget_time, time.isEmpty() ? "الدهب والعملة" : "آخر تحديث " + time);
            Intent open = new Intent(context, LauncherActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(context, 0, open,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            views.setOnClickPendingIntent(R.id.widget_root, pi);
            manager.updateAppWidget(id, views);
        }
    }

    private static String format(double value, int fractionDigits) {
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.US);
        nf.setMinimumFractionDigits(fractionDigits);
        nf.setMaximumFractionDigits(fractionDigits);
        return nf.format(value);
    }

    private static String fetch(String url) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(10000);
        conn.setRequestProperty("User-Agent", "DahabWidget/1.0");
        StringBuilder sb = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) sb.append(line);
        } finally {
            conn.disconnect();
        }
        return sb.toString();
    }
}

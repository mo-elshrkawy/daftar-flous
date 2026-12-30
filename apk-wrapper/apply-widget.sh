#!/usr/bin/env bash
# Adds the live price widget to the generated dahab TWA project.
# Bubblewrap regenerates AndroidManifest.xml on `bubblewrap update`, so
# re-run this after any regeneration. Idempotent.
set -euo pipefail
cd "$(dirname "$0")"
SRC=widget-src
DST=dahab/app/src/main

mkdir -p "$DST/java/com/moelshrkawy/dahab" "$DST/res/layout" "$DST/res/xml" "$DST/res/drawable"
cp "$SRC/java/com/moelshrkawy/dahab/PriceWidgetProvider.java" "$DST/java/com/moelshrkawy/dahab/"
cp "$SRC/res/layout/widget_price.xml" "$DST/res/layout/"
cp "$SRC/res/xml/widget_price_info.xml" "$DST/res/xml/"
cp "$SRC/res/drawable/widget_bg.xml" "$DST/res/drawable/"

python3 - <<'PY'
import pathlib
p = pathlib.Path('dahab/app/src/main/AndroidManifest.xml')
s = p.read_text()
if 'PriceWidgetProvider' not in s:
    s = s.replace(
        '<application',
        '<uses-permission android:name="android.permission.INTERNET" />\n\n    <application',
        1)
    receiver = '''
        <receiver
            android:name=".PriceWidgetProvider"
            android:exported="true"
            android:label="@string/appName">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
                <action android:name="com.moelshrkawy.dahab.WIDGET_REFRESH" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_price_info" />
        </receiver>
    </application>'''
    s = s.replace('    </application>', receiver, 1)
    p.write_text(s)
    print('manifest patched')
else:
    print('manifest already patched')
PY
echo "widget applied"

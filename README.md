# 南科校巴 · SUSTech Campus Bus

[中文](#中文) · [English](#english) · [下载 APK / Download APK](https://github.com/jason51108/sustech-campus-bus/releases/latest) · [构建记录 / Builds](https://github.com/jason51108/sustech-campus-bus/actions/workflows/android.yml)

**Android 8.0+**　|　**1 路 · 2 路 · K1 · K2**　|　**非官方应用 / Unofficial app**

## 中文

在南方科技大学等校巴时，先选站点，再看哪班车先到。首页左侧用八个文字框并排显示四条线路的两班车，右侧地图显示车辆所在位置。点一个班次，就能单独查看它的路线、沿途站点和车辆。

<p align="center"><img src="docs/selected-trip.png" width="330" alt="点选 1 路本班，左边显示四行两列，右边只保留所选车辆和路线。Selected bus and route on the right."></p>

### 看懂首页

- **各车下一站**　大号时间表示到站时间。下面显示即将到达或正在停靠的站名，以及计划或估算发车时间。未发车的班次显示首个停靠站的预计到达时间。
- **换站**　选定等车地点后，每条线路按到站先后列出两班车。上下行、始发和终点分开选择。
- **跟踪指定班次**　轻点班次框或地图上的车，其他车辆和路线随即隐藏。再次点选或点「显示全部」恢复总览。区间车只显示实际运行区间。
- **实时与估算**　前台约每 15 秒刷新，超过两分钟的定位会隐藏。部分车辆没有班次编号，应用会依据车型、方向、位置和时刻表匹配，可能存在误差。未发车或无有效定位时只显示路线和相应提示。
- **本机轨迹**　前台记录校巴位置，可暂停或清空。保留最近 24 小时、每车最多 1,500 个点。应用只申请联网权限，不读取手机 GPS。

### 安装

在 [Releases](https://github.com/jason51108/sustech-campus-bus/releases/latest) 下载 APK，在安卓设备上打开并按系统提示确认。请使用较新的 Android System WebView。更新时使用相同签名的安装包以保留记录。自行编译的调试包与发布包签名通常不同。

## English

**SUSTech Campus Bus** helps you decide which shuttle to catch at Southern University of Science and Technology in Shenzhen. Compare two trips per route on the left and follow one bus on the map on the right. The app interface is in Simplified Chinese.

- **Compare arrivals.** Tap 换站 to choose a stop. The two earliest upcoming arrivals on each route appear side by side. In the default view, times refer to each vehicle’s next stop.
- **Follow one trip.** Tap a card or a bus to isolate its route, stops and current position. Tap it again or choose 显示全部 to return to the overview. Short services show only the section they cover.
- **Check the source.** Positions refresh about every 15 seconds in the foreground and expire after two minutes. Some vehicles lack trip identifiers. Matching and arrival estimates can be inaccurate. Trips without a fresh position show their route only.
- **Keep history locally.** The app can record up to 1,500 positions per bus from the last 24 hours while open. Pause or clear history under 轨迹. It requests internet access only and does not use your phone’s GPS.

Download the APK from [Releases](https://github.com/jason51108/sustech-campus-bus/releases/latest) and confirm installation on an Android 8.0+ device with an up-to-date Android System WebView. Use the same signing certificate for in-place updates.

## 构建与测试 / Build and test

使用 JDK 17、Android SDK 35、Node.js 18 或更高版本。可在 Android Studio 打开仓库根目录。

Open the repository root in Android Studio or use JDK 17, Android SDK 35 and Node.js 18+.

~~~sh
node tests/trips.cjs
./gradlew :app:assembleDebug
~~~

Windows PowerShell 使用 `./gradlew.bat :app:assembleDebug`。输出位于 `app/build/outputs/apk/debug/app-debug.apk`。

On Windows use `./gradlew.bat :app:assembleDebug`. GitHub Actions runs the timetable tests and builds debug and unsigned release APKs. The downloadable release is signed separately. Signing keys are kept out of Git.

## 数据与许可 / Data and attribution

- [南科手册校园巴士 / SUSTech campus bus page](https://sustech.online/transport/bustimer.html) · [校巴数据 / Transit data](https://buseta.sustcra.com/routes). Public endpoints provide routes, stops, timetables, vehicles and predictions. Network requests may reveal the requested date, stop and IP address to the provider. No local track history is uploaded.
- 内置时刻表只在对应日期作为离线备用。更新的时刻表和实时定位需要联网。Bundled schedules apply only to the matching service dates. Live updates require a network connection. Treat all times as estimates.
- [Leaflet 1.9.4](https://leafletjs.com/) · [BSD 2-Clause](app/src/main/assets/LICENSE). [Gradle wrapper](gradle/LICENSE) · Apache-2.0.
- 地图数据 / Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). [Protomaps](https://protomaps.com/) via the [SUSTech mirror](https://mirrors.sustech.edu.cn/site/pmtiles-data/20250114.pmtiles). The [campus extract](app/src/main/assets/campus.json) is available under ODbL 1.0. See [the renderer](app/src/main/assets/campus.js) for the geometry format.

本项目由个人维护，与学校及校巴运营方无隶属关系。This independently maintained project is not affiliated with the university or bus operator.

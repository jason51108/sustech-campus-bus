# 南科校巴 · SUSTech Campus Bus

在南科大校园里，比较步行和直达校巴的用时，查看下一班车离你还有多远，并在到站前收到提醒。

**Android 8.0+** · **1 路 / 2 路 / K1 / K2** · **中文 / English** · 非官方应用

**[下载南科校巴地图版 2.2.0 APK · 1.42 MiB](https://raw.githubusercontent.com/jason51108/sustech-campus-bus/42577525c5c02275560a5bfa4383479f526b68c5/Bus-2.2.0.apk)**

[安装步骤](#安装步骤) · [使用指南](#使用指南) · [构建 APK](#构建-apk) · [测试](#测试) · [English](#english)

## 安装步骤

1. 在 Android 8.0 或更高版本的手机上，点击上方下载链接，保存 `Bus-2.2.0.apk`。
2. 在浏览器的下载列表或文件管理器中打开 APK。若系统提示需要授权，进入「设置」，为刚才打开文件的浏览器或文件管理器开启「允许来自此来源的应用」。
3. 返回安装界面，点击「安装」或「更新」。完成后可关闭刚才的安装授权。打开「南科校巴」，即可在线查看车辆。使用「我的位置」时再授权定位，需要到站提醒时允许通知。

> **已有旧版？** 地图版包名为 `cn.nanke.busmap`，与旧看板版可共存。请使用本页下载链接，旧版 Releases 中也有同名版本号。若提示签名不一致，请先核对安装来源，卸载会清除本机收藏。

<details>
<summary>核对 APK 文件</summary>

此文件为调试签名构建，版本代码为 15。下载后可用 PowerShell 运行 `Get-FileHash .\Bus-2.2.0.apk -Algorithm SHA256`，与下方结果比对。

```text
989ADE5599E4BB491E57AC55BEDC24A1551D257F324F54D5B75A35CFF09F88F0
```

</details>

## 界面预览

| 线路总览 | 少步行导航 |
| :---: | :---: |
| <img src="docs/overview.png" width="280" alt="校园地图上的校巴位置、行驶线路和运行车辆数"> | <img src="docs/journey.png" width="280" alt="商学院到湖畔宿舍五栋的路线对比，选中二号门至学生宿舍北的少步行方案"> |

截图使用地图版 2.2.0 的本地界面和历史班次演示。右图中，从二号门上车比从科研楼上车少走 317 米。实际班次和到站时间请以打开应用时的查询结果为准。

## 使用指南

### 从欣园到行政楼

1. 打开「导航」，起点选「欣园」，终点选「行政楼」。也可以使用「我的位置」，或单独为任一端在地图上选点并确认。
2. 比较步行方案和最多四个直达校巴方案。同一方向可同时展示最快和少步行方案，右侧 ◐、☀、☾ 按钮可在跟随系统、日间和夜间之间切换。点选班次后，在地图上查看匹配车辆、上车站和剩余路线。没有合适的直达车时可以选择步行。
3. 系统按预计抵达目的地的时间比较方案，自动匹配同方向能赶上的最近车辆。选择校巴时，开启上车提醒。上车后点「我已上车」，切换到下车提醒。选择步行时，点「开始导航」，交给高德、百度或 Google 地图带路。
4. 收藏这条路线，下次打开时按当前时间重新规划。收藏区分往返方向，使用「我的位置」时会重新定位。

### 地图和到站时间

| 看到的内容 | 含义 |
| --- | --- |
| 灰色与彩色路线 | 点选车辆后，灰色表示已驶过的路段，彩色表示接下来要走的路段。红蓝线路共线时并排显示。 |
| 未发车 | 根据始发站时刻表推断。预计发车时间与到达你所选站点的时间可能不同。 |
| 到站倒计时 | 每秒更新。约每 10 秒获取新报点，结合站间速度、停站时长和接口预估修正。 |
| 车辆平滑移动 | 两次报点间的位置来自预测。旧报点最多向前推算 24 秒，偏离线路时暂停推算。 |

提醒目标是提前约一分钟。网络中断、系统后台限制或通知权限关闭都可能影响提醒。请以现场站牌、车辆和运营公告为准。

拖动底部抽屉查看线路、站点、时刻表和导航。双指缩放地图，点右侧语言按钮切换中英文。步行虚线表示接入路网的示意段，可能穿过围栏或建筑。应用暂不规划换乘。

## 构建 APK

当前源码为地图导航版 2.2.0，包名为 `cn.nanke.busmap`。旧看板版使用 `cn.campusride.sustech`，两者可同时安装，收藏和历史记录不互通。旧版 Releases 中的 APK 不代表本分支的构建结果。

在 Windows 上准备 PowerShell 7、JDK 17、Android SDK Platform 35 和 Build Tools 35.0.0。设置 `JAVA_HOME`、`ANDROID_HOME`，并确认已生成 Android 标准调试密钥。

```powershell
# 在仓库根目录执行
./build.ps1
adb install -r ./outputs/Bus.apk
```

脚本默认读取 `~/.android/debug.keystore`，可用 `-Key` 指定其他标准调试密钥路径。安装步骤需要已连接的调试设备，也可以手动打开生成的 APK。覆盖安装需要包名与签名一致，且版本代码不能降低。卸载或清除应用数据会删除收藏。

## 测试

使用 Node.js 22 在仓库根目录运行，无需安装 npm 依赖。

```sh
node verify.cjs
node lanes-test.cjs
node progress-test.cjs
node motion-test.cjs
node vehicle-filter-test.cjs
node validate.cjs --check
node eta-test.cjs
node ranking-test.cjs
node marker-test.cjs
node lazy-test.cjs
node selection-test.cjs
```

### 车辆筛选与预测 / Vehicle filtering and prediction

只显示能匹配有效站序和线路的车辆。接口标记偏航、位置偏离对应路段超过 65 米、站序缺失或站点编号矛盾时，应用会隐藏车标，收到有效报告后再恢复。

运行 `node validate.cjs` 回放脱敏记录，按时间前 70% 拟合进站、出站和行驶速度系数，后 30% 对照未校准模型。两组都只使用预测时已知的数据。加 `--check` 核对打包参数，加 `--write` 更新参数和全量历史统计。当前连续样本只有 1、2 路，测试指标为 4 至 20 秒后的位置误差，不能代表全天到站精度。

Only vehicles with a consistent stop order and route match appear on the map. Off-route reports and positions more than 65 m from the assigned segment are hidden until a valid update arrives.

Run `node validate.cjs` to fit speed factors on the first 70% of the timeline and compare against the uncalibrated model on the remaining 30%. Use `--check` to verify bundled parameters or `--write` to regenerate them and the full historical aggregates. The sample covers routes 1 and 2. The metric measures position error 4–20 seconds ahead and does not establish all-day arrival accuracy.

## 数据、权限与许可

- [南科手册](https://sustech.online/transport/bustimer.html)提供地图和时刻表参考。[线路](https://buseta.sustcra.com/routes)、[站点](https://buseta.sustcra.com/stops)和[车辆](https://buseta.sustcra.com/vehicles/all)来自公开校巴接口。联网请求可能向服务方披露 IP 地址、查询日期和站点。
- 定位用于前台查看位置和规划路线。手选地点的名称和坐标、收藏及站间统计保存在本机。预测模型使用校巴报点。选择外部步行导航后会向对应服务传递起终点坐标。
- [Main.java](Main.java) 负责 WebView、定位和网络访问。[RideAlert.java](RideAlert.java) 通过前台服务更新提醒。后台提醒依赖通知权限和网络可用性。
- 校园路网、地物和地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，依据 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。[Protomaps 校园切片来源](https://mirrors.sustech.edu.cn/site/pmtiles-data/20250114.pmtiles) · [地图样式](assets/gl/Protomaps.txt) · [MapLibre GL JS](assets/gl/LICENSE.txt) · [Noto 字体](assets/gl/Noto-OFL.txt) · [Leaflet](assets/LICENSE.txt)。

## English

[Download the Android 2.2.0 map edition APK](https://raw.githubusercontent.com/jason51108/sustech-campus-bus/42577525c5c02275560a5bfa4383479f526b68c5/Bus-2.2.0.apk) on an Android 8.0+ device. Open the file from Downloads, allow installation from that browser or file manager if prompted, then tap **Install** or **Update**. You can revoke the installation permission afterward.

SUSTech Campus Bus is an unofficial Android app for Southern University of Science and Technology. Choose an origin and destination to compare walking with up to four direct shuttle options. Tap a vehicle to see its remaining route in color. Save frequent trips to recalculate them when you travel again.

Departure times refer to the route origin. The countdown estimates arrival at your boarding stop. Vehicle reports arrive roughly every ten seconds. Between reports the app predicts movement and corrects it as new data arrives. Boarding and alighting alerts aim to give about one minute of notice. Network and notification restrictions may delay alerts.

Build on Windows with PowerShell 7, JDK 17, Android SDK 35, Build Tools 35.0.0 and a standard Android debug keystore. Run `./build.ps1` to produce `outputs/Bus.apk`. This map edition uses a different application ID from the former dashboard edition. In-place updates require matching application IDs and signatures.

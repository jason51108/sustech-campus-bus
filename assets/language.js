let english=false,dict,rx
const sources=new WeakMap()
function makeLexicon(){
 dict={'少步行':'Less walking','同向来车':'Same direction','未发车':'Not departed','发车':'Departure','动态预测':'Live estimate','实时预报':'Live ETA','计划到站':'Scheduled arrival','等待更新':'Awaiting update','已取消收藏':'Removed','已收藏':'Saved','暂无收藏':'No saved routes','常用路线':'Saved routes','收藏':'Save','收藏保存失败':'Unable to save',
 '位置推算':'Estimated position','前台每 10 秒刷新，车标为沿线路推算位置。超过 24 秒停止推算。':'Refreshes every 10s. Positions are estimated for up to 24s.','避免车标重叠':'Separate vehicles','全部':'All','线路':'Routes','站点':'Stops','时刻表':'Schedule','导航':'Navigate','辆运行中':'in service','更新':'Updated','正在更新…':'Updating…','关闭':'Close','修改':'Edit','我的位置':'My location','选择起点':'Choose origin','选择终点':'Choose destination','查路线':'Directions','地图选点':'Pick on map','返回':'Back','取消':'Cancel','确定':'Confirm','请选择校园范围内的位置':'Choose a point on campus','请在地图上选点':'Tap a place on the map','点击地图或拖动图钉':'Tap or drag the pin','附近':' nearby','起点':'Origin','终点':'Destination','搜索建筑、校门或站名':'Building, gate or stop','搜索站名':'Search stops','站台':'Platform','去这里':'Go here','下一站':'Next stop','已到终点':'At terminus','停靠':'At','车辆位置已失效，请稍后刷新。':'Location expired. Refresh later.','车辆偏离线路或站序不明，暂不显示进度':'Vehicle off route or stop order unavailable','已驶过':'Completed','前方':'Ahead','站序推算':'Estimated','我已上车':'On board','上车提醒':'Notify me','提醒已开启':'Alert on','上车':'Board','下车':'Get off','未选车辆 · 按乘车时间估算下车':'No bus selected · estimated alert','乘车中':'On board','候车中':'Waiting','按计划估算':'Scheduled estimate','已开启到站前一分钟提醒':'One-minute alert enabled','已开启上车提醒':'Boarding alert on','已上车':'On board','请准备上车':'Get ready to board','请准备下车':'Get ready to exit','下一站即到':'Arriving next','即将到站':'Arriving','分钟后到站':' min to arrival','正在查询来车…':'Checking arrivals…','正在计算步行路线和可乘班次…':'Planning…','预计到达':'ETA','预计':'Est.','候车约':'Wait ~','沿途站点':'Stops along route','站台下车，再步行':'Get off, then walk','开始导航':'Start navigation','结束导航':'End navigation','已到达目的地附近':'Near destination','正在定位…':'Locating…','剩余':'Remaining','重新规划':'Replan','步行约':'Walk ~','步行':'Walk','小巴':'Shuttle','大巴':'Bus','暂无公告':'No notices','运营公告':'Notices','南科校巴':'SUSTech Bus','非官方应用':'Unofficial app','数据来自':'Data from ','南科手册':'SUSTech Online','和南科手册':'and SUSTech Online','更新步行路网':'Refresh walking network','前台每 15 秒刷新，超过 2 分钟的位置将隐藏。':'Refreshes every 15s. Hides data older than 2 min.','实时':'Live','计划':'Scheduled','内环':'Inner','外环':'Outer','快车':'Express','始发时间':'Departures','北京时间':'China time','绿色标记下一班':'Next departure in green','校外线路':'Off campus','静态时刻表':'Timetable','工作日':'Weekdays','周末及节假日':'Weekends & holidays','周末':'Weekends','不运营':'No service','返程':'Return','南山智园':'Nanshan iPark','集悦城':'SoFunLand','起执行':' onwards','今日暂无班次':'No service today','暂无到站预测':'No arrival forecast','暂无站点信息':'No stop data','今日剩余班次中未找到能减少步行的合适直达车。':'No suitable direct bus remaining today.','定位未授权，可手动选择起点':'Location unavailable. Choose an origin manually.','定位精度不足，请移至校园道路附近':'Poor GPS signal. Move closer to a campus path.','正在获取当前位置…':'Locating…','已定位':'Located','精度约':'Accuracy ~','站后到达':' stops to go','查询失败':'Unavailable','实时数据不可用':'Live data unavailable','站':' stops','分':' min','分钟':' min','辆':' buses','路':' Line','米':' m','等 ':'Wait ','经 ':'via ','至 ':'to ','共 ':'Total ','约 ':'~','起':'A','终':'B','上':'In','下':'Out','已隐藏过期车辆':'Stale vehicles hidden','一号门':'Gate 1','六号门':'Gate 6','食堂':'Canteen','暂停':'Pause'
 }
 for(let [x,y,n,e] of places)if(e)dict[n]=e
 for(let s of S||[])if(s.group_name_en)dict[s.group_name_zh]=s.group_name_en
 for(let r of R||[]){dict[r.name_zh]=r.name_en;for(let d of r.directions)if(d.name_en)dict[d.name_zh]=d.name_en}
 rx=new RegExp(Object.keys(dict).filter(Boolean).sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&')).join('|'),'g')
}
function translate(s){if(!dict)makeLexicon();return s.replace(rx,k=>dict[k])}
function renderLanguage(root){
 if(!root||root.nodeName=='SCRIPT'||root.nodeName=='STYLE'||root.id=='langSwitch'||root.id=='streets')return
 if(root.nodeType==3){
 let old=sources.get(root),src=old&&root.data==old.last?old.src:root.data
 if(!/[\u3400-\u9fff]/.test(src))return
 let value=english?translate(src):src
 sources.set(root,{src,last:value});if(root.data!==value)root.data=value
 }else if(root.nodeType==1){
 if(root.placeholder){root.dataset.zh??=root.placeholder;root.placeholder=english?translate(root.dataset.zh):root.dataset.zh}
 for(let n of root.childNodes)renderLanguage(n)
 }
}
function switchLanguage(){
 english=!english;makeLexicon();document.documentElement.lang=english?'en':'zh'
 $('langSwitch').textContent=english?'中文':'EN'
 renderLanguage(document.body)
}
new MutationObserver(changes=>{for(let c of changes)for(let n of c.addedNodes)if(n.parentElement?.id!='langSwitch'&&english)renderLanguage(n)}).observe(document.body,{subtree:true,childList:true})

using System;
using System.Collections.Generic;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Diagnostics;
using System.Linq;
using System.Text;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Timer = System.Windows.Forms.Timer;

// A direct csc build has no generated TargetFrameworkAttribute. Without it
// HttpWebRequest uses legacy TLS defaults even on machines running .NET 4.8.
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]

namespace AramVn {
  static class Program {
    public static readonly string Root=AppDomain.CurrentDomain.BaseDirectory;
    public static readonly string Profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ARAMMayhemVN");
    public static bool Test,CheckClient;
    public static readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=24000000};
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [STAThread] static void Main(string[] args) {
      Test=args.Contains("--self-test");
      CheckClient=Test&&args.Contains("--client");
      try {SetProcessDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){}
      Application.EnableVisualStyles();
      Application.SetCompatibleTextRenderingDefault(false);
      Directory.CreateDirectory(Profile);
      bool first;
      using(var guard=new Mutex(true,Test?"Local\\AramMayhemVN_Test":"Local\\AramMayhemVN",out first)) {
        if(!first) {MessageBox.Show("Ứng dụng đã mở. Bạn có thể bật lớp phủ từ khay hệ thống.","ARAM Mayhem VN");return;}
        try { Application.Run(new Main()); }
        catch(Exception e){Error(e);}
      }
    }
    public static void Log(string text) {
      File.AppendAllText(Path.Combine(Profile,Test?"test.log":"app.log"),DateTime.Now.ToString("s")+" "+text+Environment.NewLine);
    }
    public static void Error(Exception ex) {
      Log(ex.ToString());
      Environment.ExitCode=1;
      if(!Test) MessageBox.Show("Không mở được giao diện. Hãy kiểm tra Microsoft Edge WebView2 và giải nén đầy đủ thư mục.\n\n"+ex.Message,"ARAM Mayhem VN");
    }
  }

  static class Win {
    [DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr hwnd,int id,uint modifiers,uint key);
    [DllImport("user32.dll")] public static extern bool UnregisterHotKey(IntPtr hwnd,int id);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd,StringBuilder name,int size);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd,StringBuilder text,int size);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd,out Rectangle rect);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr hwnd,ref Point p);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr hwnd,uint flags);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(Point p);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string cls,string title);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hwnd,int n);
    [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr hwnd,int n,int value);
    [DllImport("user32.dll")] public static extern bool ReleaseCapture();
    [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hwnd,int msg,int a,int b);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int w,int h,uint flags);
    static IntPtr lobbyWindow;
    static string WindowType(IntPtr fg){
      var cls=new StringBuilder(128);
      GetClassName(fg,cls,128);
      if(cls.ToString()=="RiotWindowClass")return "game";
      if(cls.ToString()!="RCLIENT")return "";
      var title=new StringBuilder(256);
      GetWindowText(fg,title,256);
      return title.ToString().Contains("League of Legends")||title.ToString().Contains("Liên Minh Huyền Thoại")?"lobby":"";
    }
    static bool ClientArea(IntPtr hwnd,out Rectangle region){
      var p=Point.Empty;
      if(!GetClientRect(hwnd,out region)||!ClientToScreen(hwnd,ref p))return false;
      region.Location=p;
      return region.Width>=640&&region.Height>=360&&SystemInformation.VirtualScreen.Contains(region);
    }
    public static string Scene(out Rectangle region) {
      var fg=GetForegroundWindow();
      string type=WindowType(fg);
      region=Rectangle.Empty;
      if(type==""||!ClientArea(fg,out region))return "";
      if(type=="lobby")lobbyWindow=fg;
      return type;
    }
    // Selection pop-ups can temporarily own the foreground. Use the client
    // underneath them for panel positioning only, never for screen captures.
    internal static string PanelScene(out Rectangle region,bool selecting){
      string scene=Scene(out region);
      if(!selecting||scene!="")return scene;
      if(lobbyWindow==IntPtr.Zero||WindowType(lobbyWindow)!="lobby"){
        lobbyWindow=FindWindow("RCLIENT","League of Legends");
        if(lobbyWindow==IntPtr.Zero)lobbyWindow=FindWindow("RCLIENT","Liên Minh Huyền Thoại");
      }
      var hwnd=lobbyWindow;
      Rectangle area;
      if(hwnd==IntPtr.Zero||IsIconic(hwnd)||!IsWindowVisible(hwnd)||!ClientArea(hwnd,out area))return "";
      bool visible=GetAncestor(GetForegroundWindow(),3)==hwnd;
      if(!visible){
        int hits=0;
        for(int i=1;i<=3&&hits<2;i++)for(int j=1;j<=2&&hits<2;j++){
          var point=new Point(area.X+area.Width*i/4,area.Y+area.Height*j/3);
          var w=WindowFromPoint(point);
          if(w==hwnd||GetAncestor(w,2)==hwnd)hits++;
        }
        visible=hits>=2;
      }
      if(!visible)return "";
      region=area;
      return "lobby";
    }
  }

  // Count elapsed time rather than timer ticks. A focus handoff in League
  // should not hide the board. Switching to another app still hides it.
  sealed class FocusDelay {
    DateTime lost=DateTime.MinValue;
    public bool ShouldHide(DateTime now,bool selecting,bool related){
      if(related){lost=DateTime.MinValue;return false;}
      if(lost==DateTime.MinValue)lost=now;
      return (now-lost).TotalMilliseconds>=(selecting?750:180);
    }
  }

  class Surface:Form {
    public readonly WebView2 Web=new WebView2();
    public bool Ready;
    public bool Floating;
    const string Origin="https://aramvn.invalid/";
    public Action<string> Receive;
    public Surface(bool mini) {
      Floating=mini;
      Text="ARAM Mayhem VN"+(mini?" · Lớp phủ":"");
      Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
      BackColor=Color.FromArgb(12,13,21);
      AutoScaleMode=AutoScaleMode.None;
      ShowInTaskbar=!mini&&!Program.Test;
      StartPosition=FormStartPosition.Manual;
      Web.Dock=DockStyle.Fill;
      Web.DefaultBackgroundColor=BackColor;
      Controls.Add(Web);
      if(mini) {FormBorderStyle=FormBorderStyle.None;TopMost=true;}
    }
    protected override bool ShowWithoutActivation {get{return Floating||Program.Test;}}
    public async Task Start(CoreWebView2Environment env) {
      await Web.EnsureCoreWebView2Async(env);
      var core=Web.CoreWebView2;
      core.Settings.AreDevToolsEnabled=false;
      core.Settings.AreDefaultContextMenusEnabled=false;
      core.Settings.AreBrowserAcceleratorKeysEnabled=false;
      core.Settings.IsStatusBarEnabled=false;
      core.Settings.IsZoomControlEnabled=false;
      core.Settings.IsPinchZoomEnabled=false;
      core.Settings.AreHostObjectsAllowed=false;
      core.SetVirtualHostNameToFolderMapping("aramvn.invalid",Path.Combine(Program.Root,"app"),CoreWebView2HostResourceAccessKind.Deny);
      core.NavigationStarting+=(s,e)=>{
        if(e.Uri!=Origin+"index.html"&&e.Uri!=Origin+"index.html?overlay")e.Cancel=true;
      };
      core.NewWindowRequested+=(s,e)=>{
        e.Handled=true;
        Uri uri;
        if(!Program.Test&&Uri.TryCreate(e.Uri,UriKind.Absolute,out uri)&&uri.Scheme=="https" &&
          new[]{"github.com","arammayhem.com","aramhex.com","creativecommons.org","www.communitydragon.org"}.Contains(uri.Host))
            Process.Start(new ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true});
      };
      core.WebMessageReceived+=(s,e)=>{
        if(e.Source!=Origin+"index.html" && e.Source!=Origin+"index.html?overlay")return;
        string message=e.TryGetWebMessageAsString();
        if(message=="ready") Ready=true;
        if(Receive!=null)Receive(message);
      };
      core.Navigate(Origin+"index.html"+(Floating?"?overlay":""));
    }
    public void Send(object obj) {
      if(Ready&&!IsDisposed&&Web.CoreWebView2!=null)Web.CoreWebView2.PostWebMessageAsJson(Program.Json.Serialize(obj));
    }
    public void ClickThrough(bool value){
      int flags=Win.GetWindowLong(Handle,-20);
      Win.SetWindowLong(Handle,-20,value?(flags|0x80020):(flags&~0x20));
    }
  }

  public class Options {
    public int hours=3, opacity=95, x=int.MinValue, y=int.MinValue;
    public int[] shortcuts={8,9,10};
    public string cards="smart";
    public bool ocr=true, examples=false, hold=false, positionLock=false, exitWithClient=false;
    public string lobbyCorner="same";
    public int period=60;
    public bool autoLobby=true;
    public bool detect=false, lcu=true, autoHide=true, minimizeToTray=false, autoSpells=false;
    public string flashSlot="F", overlaySize="md", overlayCorner="tr";
  }
  partial class Main:Surface {
    readonly Surface overlay=new Surface(true);
    readonly Timer timer=new Timer{Interval=1000};
    readonly Timer pulse=new Timer{Interval=60};
    LeagueEvents events;
    int liveRevision,awaitingFrame;
    object latestLive;
    bool hasRoster,inGameView;
    DateTime lastGoodLobby=DateTime.MinValue;
    DateTime lastGoodGame=DateTime.MinValue;
    bool retryGame;
    Stopwatch captureClock=new Stopwatch();
    volatile bool closing;
    bool eventFeed,manualPending,savingExample,shortWindow;
    DateTime lastPush=DateTime.MinValue,sentFrameAt=DateTime.MinValue;
    string currentScene="";
    Rectangle clientArea;
    readonly FrameGrabber grabber=new FrameGrabber();
    readonly string config=Path.Combine(Program.Profile,"options.json");
    readonly List<string> badKeys=new List<string>();
    readonly bool debugMode=File.Exists(Path.Combine(Program.Root,"debug.txt"))||File.Exists(Path.Combine(Program.Profile,"debug.txt"));
    NotifyIcon tray;
    Options options=new Options();
    DateTime next=DateTime.MaxValue;
    string kind="idle",check="",available="",lastScene="",phase="",gameMode="",lastLiveDigest="";
    double gameTime=0;
    bool releaseFailed,lcuConnected,liveConnected,liveBusy,autoHidden,exiting,pendingUpdateReload;
    bool locked, checking, working, keys, autoPopup, suppressed;
    readonly FocusDelay focus=new FocusDelay();
    int noCards, liveTicks;
    DateTime lastLivePoll=DateTime.MinValue;
    public Main():base(false){
      if(!Program.Test&&File.Exists(config)){
        try{options=Program.Json.Deserialize<Options>(File.ReadAllText(config))??new Options();}
        catch(Exception e){Program.Log(e.Message);}
      }
      if(options.shortcuts==null||options.shortcuts.Length!=3||options.shortcuts.Distinct().Count()!=3||
        options.shortcuts.Any(n=>n<5||n>11))options.shortcuts=new[]{8,9,10};
      if(!new[]{40,60,120}.Contains(options.period))options.period=60;
      if(!new[]{"same","tr","tl","br"}.Contains(options.lobbyCorner))options.lobbyCorner="same";
      if(options.flashSlot!="D"&&options.flashSlot!="F")options.flashSlot="F";
      if(options.overlaySize!="sm"&&options.overlaySize!="md"&&options.overlaySize!="lg")options.overlaySize="md";
      if(options.overlayCorner!="tr"&&options.overlayCorner!="tl"&&options.overlayCorner!="br"&&options.overlayCorner!="free")options.overlayCorner="tr";
      var area=Screen.PrimaryScreen.WorkingArea;
      double scale=DeviceDpi/96.0;
      Width=Math.Min(area.Width,(int)(1370*scale));
      Height=Math.Min(area.Height,(int)(960*scale));
      Location=new Point(area.X+(area.Width-Width)/2,area.Y+(area.Height-Height)/2);
      MinimumSize=new Size(730,500);
      ApplyOverlayLayout(true);
      if(Program.Test){Opacity=0;overlay.Opacity=0;options.hours=0;}
      else overlay.Opacity=Math.Min(1,Math.Max(.65,options.opacity*.01));
      badgeTimer.Tick+=(s,e)=>CheckBadgeFocus();
      Receive=message=>HandleMessage(message,this);
      overlay.Receive=message=>HandleMessage(message,overlay);
      overlay.FormClosing+=(s,e)=>{if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;HideFloat();}};
      FormClosing+=(s,e)=>{
        if(!exiting&&!Program.Test&&options.minimizeToTray&&e.CloseReason==CloseReason.UserClosing){
          e.Cancel=true;Hide();
          if(tray!=null)tray.ShowBalloonTip(1800,"ARAM Mayhem VN","Đang chạy trong khay hệ thống. Nhấn "+Shortcut(0)+" để mở lớp phủ.",ToolTipIcon.Info);
        }
      };
      FormClosed+=(s,e)=>{
        closing=true;
        if(events!=null)events.Dispose();
        timer.Stop();pulse.Dispose();badgeTimer.Dispose();
        if(!working)grabber.Dispose();
        foreach(var badge in badges)badge.Dispose();
        for(int i=8;i<=10;i++)Win.UnregisterHotKey(Handle,i);
        Win.UnregisterHotKey(Handle,11);
        if(tray!=null){tray.Visible=false;tray.Dispose();tray=null;}
        SaveOptions();overlay.Dispose();
      };
      if(!Program.Test)InitTray();
      timer.Tick+=(s,e)=>Tick();
      pulse.Tick+=(s,e)=>Pulse();
      Shown+=async(s,e)=>{
        try{
          var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Profile,Program.Test?"WebTest":"Web"));
          try{ocrLanguages=await Task.Run(()=>CardOcr.Languages());}catch{ocrLanguages="";}
          await Start(env);
          overlay.CreateControl();
          var handle=overlay.Handle;
          await overlay.Start(env);
          if(Program.Test){await SelfTest();return;}
          RegisterShortcuts();
          if(options.hours>0)next=DateTime.UtcNow.AddSeconds(3);
          timer.Start();
          ConnectEvents();pulse.Start();Pulse();
          State();
          if(badKeys.Count>0)Send(new{type="toast",text="Phím tắt bị trùng: "+string.Join(", ",badKeys.ToArray())});
        }catch(Exception ex){Program.Error(ex);Close();}
      };
    }
    string Shortcut(int index){return "Alt + F"+options.shortcuts[index];}
    void RegisterShortcuts(){
      badKeys.Clear();
      Win.UnregisterHotKey(Handle,11);
      if(options.examples&&!Win.RegisterHotKey(Handle,11,0x4005,0x78))badKeys.Add("Alt + Shift + F9");
      for(int i=0;i<3;i++){
        if(!Win.RegisterHotKey(Handle,8+i,0x4001,(uint)(0x70+options.shortcuts[i]-1)))badKeys.Add(Shortcut(i));
      }
      keys=badKeys.Count==0;
    }
    void ChangeShortcut(string msg,Surface from){
      var fields=msg.Split(':');
      int index,key;
      if(fields.Length!=3||!int.TryParse(fields[1],out index)||index<0||index>2||
         !int.TryParse(fields[2],out key)||key<5||key>11)return;
      if(options.shortcuts[index]!=key&&options.shortcuts.Contains(key)){
        from.Send(new{type="toast",text="Phím này đã dùng cho thao tác khác."});State();return;
      }
      int previous=options.shortcuts[index];
      for(int i=8;i<=10;i++)Win.UnregisterHotKey(Handle,i);
      options.shortcuts[index]=key;
      RegisterShortcuts();
      if(badKeys.Contains(Shortcut(index))){
        from.Send(new{type="toast",text="Không đăng ký được "+Shortcut(index)+". Đã giữ phím cũ."});
        for(int i=8;i<=10;i++)Win.UnregisterHotKey(Handle,i);
        options.shortcuts[index]=previous;
        RegisterShortcuts();
      }
      SaveOptions();State();
    }
    void InitTray(){
      var menu=new ContextMenuStrip();
      menu.Items.Add("Mở cửa sổ chính",null,delegate{ShowMain();});
      menu.Items.Add("Bật/ẩn lớp phủ",null,delegate{Toggle();});
      menu.Items.Add("Quét màn hình",null,delegate{Scan(false);});
      menu.Items.Add("Khóa/mở nhấp xuyên",null,delegate{Lock();});
      menu.Opening+=(s,e)=>{
        for(int i=0;i<3;i++)((ToolStripMenuItem)menu.Items[1+i]).ShortcutKeyDisplayString=Shortcut(i);
      };
      menu.Items.Add("Kiểm tra cập nhật",null,delegate{CheckUpdates();});
      menu.Items.Add(new ToolStripSeparator());
      menu.Items.Add("Thoát",null,delegate{exiting=true;Close();});
      tray=new NotifyIcon{
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),
        Text="ARAM Mayhem VN",
        ContextMenuStrip=menu,
        Visible=true
      };
      tray.DoubleClick+=delegate{ShowMain();};
    }
    void ShowMain(){
      Show();
      if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;
      Activate();
    }
    void ApplyOverlayLayout(bool initial){
      string corner=Corner;
      var area=clientArea.IsEmpty||corner=="free"?Screen.PrimaryScreen.WorkingArea:clientArea;
      double scale=DeviceDpi/96.0;
      int w=390,h=625;
      if(options.overlaySize=="sm"){w=340;h=500;}
      else if(options.overlaySize=="lg"){w=440;h=720;}
      if(shortWindow)h=Math.Min(515,h);
      overlay.Size=new Size(Math.Min(area.Width-30,(int)(w*scale)),Math.Min(area.Height-12,(int)(h*scale)));
      Point pos;
      if(corner=="tl")pos=new Point(area.Left+15,area.Top+Math.Min(90,(area.Height-overlay.Height)/2));
      else if(corner=="br")pos=new Point(area.Right-overlay.Width-15,area.Bottom-overlay.Height-15);
      else if(corner=="free"&&options.x!=int.MinValue){
        pos=new Point(options.x,options.y);
        if(!Screen.AllScreens.Any(s=>s.WorkingArea.Contains(new Rectangle(pos,overlay.Size))))
          pos=new Point(area.Right-overlay.Width-15,area.Y+Math.Min(90,(area.Height-overlay.Height)/2));
      }else if(!initial&&corner=="free"){
        pos=overlay.Location;
      }else{
        pos=new Point(area.Right-overlay.Width-15,area.Y+Math.Min(90,(area.Height-overlay.Height)/2));
      }
      if(corner!="free"){
        pos.Y=Math.Max(area.Top,Math.Min(pos.Y,area.Bottom-overlay.Height));
      }
      overlay.Location=pos;
    }
    bool InMatchPhase(){
      return phase=="ChampSelect"||phase=="GameStart"||phase=="InProgress"||phase=="Reconnect";
    }
    void SaveOptions(){
      if(Program.Test)return;
      if(Corner=="free"){options.x=overlay.Left;options.y=overlay.Top;}
      try{File.WriteAllText(config,Program.Json.Serialize(options));}catch(Exception e){Program.Log(e.Message);}
    }
    void State(){
      var state=new{type="state",version=typeof(Main).Assembly.GetName().Version.ToString(3),kind=kind,interval=options.hours,opacity=options.opacity,detect=options.detect,
        @checked=check,overlay=overlay.Visible,locked=locked,keys=keys,badKeys=badKeys.ToArray(),available=available,releaseFailed=releaseFailed,
        hold=options.hold,period=options.period,positionLock=options.positionLock,exitWithClient=options.exitWithClient,
        lobbyCorner=options.lobbyCorner,screen=clientArea.IsEmpty?"":clientArea.Width+" × "+clientArea.Height,
        shortcuts=options.shortcuts,cards=options.cards,examples=options.examples,ocr=options.ocr,ocrLanguages=ocrLanguages,
        autoLobby=options.autoLobby,events=eventFeed,lcuEnabled=options.lcu,autoHide=options.autoHide,minimizeToTray=options.minimizeToTray,autoSpells=options.autoSpells,
        flashSlot=options.flashSlot,overlaySize=options.overlaySize,overlayCorner=options.overlayCorner,debug=debugMode,
        phase=phase,lcuConnected=lcuConnected,liveConnected=liveConnected,gameTime=gameTime,gameMode=gameMode};
      Send(state);overlay.Send(state);
    }
    void ShowFloat(bool automatic=false){
      if(automatic&&suppressed)return;
      if(!automatic)suppressed=false;
      if(!overlay.Visible){
        autoPopup=automatic;
        overlay.Show();
        Win.SetWindowPos(overlay.Handle,new IntPtr(-1),0,0,0,0,0x13);
        overlay.ClickThrough(locked);
        State();
      }
    }
    void HideFloat(bool explicitHide=true){
      if(explicitHide){autoHidden=false;suppressed=true;CancelCapture();}
      autoHidden=false;overlay.Hide();autoPopup=false;
      if(explicitHide&&locked){locked=false;overlay.ClickThrough(false);}
      State();
    }
    void Toggle(){
      if(overlay.Visible||ShowingBadges)HideFloat();else ShowFloat();
    }
    void Lock(){
      if(!overlay.Visible)return;
      locked=!locked;
      overlay.ClickThrough(locked);State();
    }
    static readonly string ExamplesPath=Path.Combine(Program.Profile,"MauLoi");
    async void SaveExample(){
      Rectangle area;
      if(!options.examples||savingExample||Win.Scene(out area)!="game")return;
      savingExample=true;
      string result;
      try{
        bool ok=await Task.Run(()=>FrameGrabber.SaveExample(area,ExamplesPath));
        result=ok?"Đã lưu vùng thẻ trên máy.":"Không nhận ra vùng thẻ. Chưa lưu ảnh.";
      }catch{result="Không lưu được mẫu trên máy.";}
      finally{savingExample=false;}
      if(!closing&&tray!=null)tray.ShowBalloonTip(1800,"ARAM Mayhem VN",result,ToolTipIcon.Info);
    }
    protected override void WndProc(ref Message msg){
      if(msg.Msg==0x0312) {
        switch(msg.WParam.ToInt32()){
          case 8:
            if(options.hold&&!overlay.Visible){peeking=true;ShowFloat();}
            else Toggle();
            break;
          case 9:Scan(false);break;
          case 10:Lock();break;
          case 11:SaveExample();break;
        }
      }
      base.WndProc(ref msg);
    }
    void HandleMessage(string msg,Surface from){
      int n;
      if(msg=="ready"){
        State();
        if(latestLive!=null)from.Send(latestLive);
        return;
      }
      if(Program.Test&&from==overlay&&msg.StartsWith("measured:")&&probeDone!=null){
        probeDone.TrySetResult(msg.Substring(9));return;
      }
      if((msg.StartsWith("done:")||msg.StartsWith("next:"))&&from==overlay){
        if(int.TryParse(msg.Substring(5),out n)&&awaitingFrame==n){
          awaitingFrame=0;
          if(debugMode)Program.Log("WebView response "+(int)(DateTime.UtcNow-sentFrameAt).TotalMilliseconds+" ms");
          if(manualPending){manualPending=false;Scan(false);}
        }
        return;
      }
      if(msg=="timings"){ReportLatency(from);return;}
      if(from==this&&msg.StartsWith("history:")){HistoryMessage(msg.Substring(8));return;}
      if(PreferencesMessage(msg,from))return;
      if(msg.StartsWith("hotkey:")&&!Program.Test){ChangeShortcut(msg,from);return;}
      if(msg.StartsWith("titles:")){RecognizeTitles(msg.Substring(7),from);return;}
      if(msg.StartsWith("labels:")&&from==overlay){PresentCards(msg.Substring(7));return;}
      if(msg=="cards:both"||msg=="cards:panel"||msg=="cards:smart"){
        options.cards=msg.Substring(6);ClearBadges();SaveOptions();State();return;
      }
      if(!Program.Test&&(msg=="examples:1"||msg=="examples:0")){
        options.examples=msg=="examples:1";
        for(int i=8;i<=10;i++)Win.UnregisterHotKey(Handle,i);
        RegisterShortcuts();SaveOptions();State();return;
      }
      if(!Program.Test&&msg=="openExamples"){
        try{Directory.CreateDirectory(ExamplesPath);Process.Start(new ProcessStartInfo(ExamplesPath){UseShellExecute=true});}
        catch{from.Send(new{type="toast",text="Không mở được thư mục."});}
        return;
      }
      if(msg=="ocr:1"||msg=="ocr:0"){options.ocr=msg=="ocr:1";SaveOptions();State();return;}
      if(from==overlay&&(msg=="shortWindow:1"||msg=="shortWindow:0")){
        shortWindow=msg=="shortWindow:1";ApplyOverlayLayout(false);return;
      }
      if(msg=="toggle")Toggle();
      if(msg=="hide")HideFloat();
      if(msg=="drag"&&from==overlay&&!locked&&!options.positionLock){
        if(currentScene=="lobby")options.lobbyCorner="same";
        Win.ReleaseCapture();Win.SendMessage(overlay.Handle,0xA1,2,0);options.overlayCorner="free";SaveOptions();State();
      }
      if(msg=="scan"&&!Program.Test)from.Send(new{type="toast",text="Chuyển sang LoL và nhấn "+Shortcut(1)+" để quét lõi."});
      if(msg=="update"&&!Program.Test)CheckUpdates();
      if(msg=="restart"&&!Program.Test){RestartApp();return;}
      if(msg=="quit"&&!Program.Test){exiting=true;Close();return;}
      if(msg=="found"&&((!suppressed&&currentScene!="")||Program.Test)){noCards=0;autoHidden=false;ShowFloat(true);}
      if(msg=="cardsOnly"&&ShowingBadges){
        noCards=0;
        if(autoPopup){HideFloat(false);autoHidden=false;}
      }
      if(msg=="miss")Miss();
      if(from==overlay&&msg=="manualResult"&&!suppressed&&currentScene=="game")ShowFloat();
      if(from==overlay&&msg=="notCards"){
        ClearBadges();noCards=0;
        if(autoPopup&&currentScene=="game"){HideFloat(false);overlay.Send(new{type="reset"});}
        return;
      }
      if(from==overlay&&msg.StartsWith("retry:")&&int.TryParse(msg.Substring(6),out n)&&n==captureFrame){
        grabber.RequestNext();return;
      }
      if(!Program.Test&&from==overlay&&msg=="favoriteSound"&&currentScene=="lobby"){
        System.Media.SystemSounds.Asterisk.Play();return;
      }
      if(msg=="cycleOpacity"){
        int nextOp=options.opacity>=92?84:(options.opacity>=78?70:98);
        options.opacity=nextOp;overlay.Opacity=nextOp*.01;overlay.ClickThrough(locked);SaveOptions();State();
      }
      if(msg.StartsWith("interval:")&&int.TryParse(msg.Substring(9),out n)&&new[]{0,1,3,6,12,24}.Contains(n)){
        options.hours=n;SaveOptions();Schedule();State();
      }
      if(msg.StartsWith("opacity:")&&int.TryParse(msg.Substring(8),out n)&&n>=65&&n<=100){
        options.opacity=n;overlay.Opacity=n*.01;overlay.ClickThrough(locked);SaveOptions();State();
      }
      if(msg=="auto:1"||msg=="auto:0"){
        options.detect=msg=="auto:1";
        if(!options.detect){
          CancelCapture();
          if(autoPopup&&phase!="ChampSelect")HideFloat();
        }else suppressed=false;
        SaveOptions();State();
      }
      if(msg=="autoLobby:1"||msg=="autoLobby:0"){
        options.autoLobby=msg=="autoLobby:1";
        if(!options.autoLobby&&lastScene=="lobby"){
          CancelCapture();
          if(autoPopup)HideFloat(false);
        }
        if(options.autoLobby)suppressed=false;
        SaveOptions();State();return;
      }
      if(msg=="lcu:1"||msg=="lcu:0"){
        options.lcu=msg=="lcu:1";
        if(!options.lcu){
          ForgetPlayer();lcuConnected=false;liveConnected=false;phase="";lastLiveDigest="";
          if(autoPopup)HideFloat(false);
          var reset=new{type="live",phase="None",source="off"};
          hasRoster=false;latestLive=reset;overlay.Send(reset);Send(reset);
        }
        ConnectEvents();
        SaveOptions();State();
      }
      if(msg=="autoHide:1"||msg=="autoHide:0"){options.autoHide=msg=="autoHide:1";SaveOptions();State();}
      if(msg=="tray:1"||msg=="tray:0"){options.minimizeToTray=msg=="tray:1";SaveOptions();State();}
      if(msg=="autoSpells:1"||msg=="autoSpells:0"){options.autoSpells=msg=="autoSpells:1";SaveOptions();State();}
      if(msg=="flash:D"||msg=="flash:F"){options.flashSlot=msg.Substring(6);SaveOptions();State();}
      if(msg.StartsWith("size:")){
        string sz=msg.Substring(5);
        if(sz=="sm"||sz=="md"||sz=="lg"){options.overlaySize=sz;ApplyOverlayLayout(false);SaveOptions();State();}
      }
      if(msg.StartsWith("corner:")){
        string c=msg.Substring(7);
        if(c=="tr"||c=="tl"||c=="br"||c=="free"){options.overlayCorner=c;ApplyOverlayLayout(false);SaveOptions();State();}
      }
      if(msg.StartsWith("applySpells:")&&!Program.Test){
        string[] sp=msg.Substring(12).Split('+');
        int s1,s2;
        if(sp.Length==2&&int.TryParse(sp[0],out s1)&&int.TryParse(sp[1],out s2)){
          Task.Run(delegate{
            string res;
            bool ok=LiveClient.ApplySpells(s1,s2,out res);
            if(!IsDisposed)BeginInvoke(new Action(delegate{
              from.Send(new{type="actionResult",ok=ok,text=res});
            }));
          });
        }
      }
      if(msg.StartsWith("swapBench:")&&!Program.Test){
        int cid;
        if(int.TryParse(msg.Substring(10),out cid)){
          Task.Run(delegate{
            string res;
            bool ok=LiveClient.SwapBench(cid,out res);
            if(!IsDisposed)BeginInvoke(new Action(delegate{
              if(ok&&options.lcu){lastLivePoll=DateTime.MinValue;if(!liveBusy)PollLive();}
              from.Send(new{type="actionResult",ok=ok,text=res});
            }));
          });
        }
      }
      if(msg.StartsWith("exportItems:")&&!Program.Test){
        string raw=msg.Substring(12);
        Task.Run(delegate{
          string res;
          bool ok=LiveClient.ExportItemSet(raw,out res);
          if(!IsDisposed)BeginInvoke(new Action(delegate{
            from.Send(new{type="actionResult",ok=ok,text=res});
          }));
        });
      }
    }
    void RestartApp(){
      try{
        string portable=Environment.GetEnvironmentVariable("ARAM_PORTABLE");
        string exe=!string.IsNullOrEmpty(portable)?Path.Combine(portable,"ARAM-Mayhem-VN.exe"):Application.ExecutablePath;
        if(!File.Exists(exe))exe=Application.ExecutablePath;
        exiting=true;
        Process.Start(new ProcessStartInfo(exe){WorkingDirectory=Path.GetDirectoryName(exe),UseShellExecute=true});
        Close();
      }catch(Exception ex){
        Program.Log("Restart: "+ex.Message);
        exiting=false;
        Send(new{type="toast",text="Không khởi động lại được. Hãy đóng và mở lại ứng dụng."});
      }
    }
    void CancelCapture(){
      captureFrame++;awaitingFrame=0;manualPending=false;
      ClearBadges();overlay.Send(new{type="cancelCapture"});
    }
    void Miss(){
      if(noCards<5)noCards++;
      if(noCards==4){
        suppressed=false;ClearBadges();
        if(autoPopup){HideFloat(false);overlay.Send(new{type="reset"});}
        else overlay.Send(new{type="endHand"});
      }
    }
    void Tick(){
      CheckClientExit();if(closing)return;
      CheckHistory();
      if(DateTime.UtcNow>=next&&!checking&&!InMatchPhase())CheckUpdates();
      if(pendingUpdateReload&&!InMatchPhase()){
        pendingUpdateReload=false;
        Send(new{type="updated"});overlay.Send(new{type="updated"});
      }
    }
    void ConnectEvents(){
      liveRevision++;eventFeed=false;lastPush=DateTime.MinValue;lastLivePoll=DateTime.MinValue;
      if(events!=null){events.Dispose();events=null;}
      if(Program.Test||!options.lcu)return;
      LeagueEvents stream=null;
      stream=new LeagueEvents(snap=>{
        if(closing)return;
        try{BeginInvoke(new Action(()=>{
          if(closing||events!=stream||!options.lcu)return;
          liveRevision++;
          bool newFeed=!eventFeed;eventFeed=true;
          // A phase event contains no roster. Request it now without clearing a newer one.
          if(snap.Phase=="ChampSelect"&&snap.Team.Count==0&&snap.Bench.Count==0){
            if(phase!="ChampSelect"){suppressed=false;phase=snap.Phase;lcuConnected=true;State();}
            lastLivePoll=DateTime.MinValue;if(!liveBusy)PollLive();return;
          }
          if(snap.Phase=="ChampSelect")lastPush=DateTime.UtcNow;
          else lastLivePoll=DateTime.MinValue;
          PublishLive(snap,newFeed);
        }));}catch(InvalidOperationException){}
      },LiveClient.ReadLockfile);
      events=stream;events.Start();
    }
    void Pulse(){
      if(closing||Program.Test)return;
      var now=DateTime.UtcNow;
      Rectangle area;
      CheckPeek();
      string scene=Win.PanelScene(out area,phase=="ChampSelect"&&options.lcu);
      if(scene!=""&&(area!=clientArea||scene!=currentScene)){
        clientArea=area;
        if(scene==currentScene&&Corner!="free")ApplyOverlayLayout(false);
      }
      if(scene!=currentScene){
        currentScene=scene;
        if(scene!="")ApplyOverlayLayout(false);
        CancelCapture();grabber.RequestNext();
        if(scene=="lobby")inGameView=false;
        if(scene=="game"&&!inGameView&&overlay.Ready){
          inGameView=true;overlay.Send(new{type="gameView"});
        }
        if(scene!="")lastLivePoll=DateTime.MinValue;
      }
      int period=peeking?40:scene=="game"&&options.detect?options.period:scene=="lobby"||phase=="ChampSelect"?60:225;
      if(period!=pulse.Interval)pulse.Interval=period;
      double sincePush=(now-lastPush).TotalMilliseconds;
      int poll=phase=="ChampSelect"?(sincePush<1600?550:115):retryGame?250:scene=="lobby"?320:1800;
      if(options.lcu&&!liveBusy&&(now-lastLivePoll).TotalMilliseconds>=poll)PollLive();
      var fg=Win.GetForegroundWindow();
      bool shouldHide=focus.ShouldHide(now,phase=="ChampSelect",scene!=""||fg==Handle||fg==overlay.Handle||!overlay.Visible);
      if(options.autoHide&&(autoPopup||lastScene!="")&&(overlay.Visible||autoHidden)){
        if(shouldHide){
          if(overlay.Visible){autoHidden=true;overlay.Hide();State();}
        }else{
          if(autoHidden&&!suppressed&&scene!=""){autoHidden=false;overlay.Show();Win.SetWindowPos(overlay.Handle,new IntPtr(-1),0,0,0,0,0x13);overlay.ClickThrough(locked);State();}
        }
      }
      if(scene=="lobby"&&lcuConnected&&phase=="ChampSelect"){
        lastScene=scene;noCards=0;
        if(options.autoLobby&&hasRoster)ShowFloat(true);
        return;
      }
      // Never scan lobby pixels in a loop. Only Alt+F9 requests an image fallback.
      if(options.detect&&!working&&scene=="game")Scan(true);
    }
    async void PollLive(){
      liveBusy=true;lastLivePoll=DateTime.UtcNow;
      int revision=liveRevision;
      bool select=phase=="ChampSelect",tryLive=currentScene!="lobby";
      try{
        var snap=await Task.Run(()=>LiveClient.Poll(true,select,tryLive));
        if(closing||IsDisposed||revision!=liveRevision||!options.lcu)return;
        if(phase=="ChampSelect"&&hasRoster&&!snap.LcuConnected&&!snap.LiveConnected&&
           (DateTime.UtcNow-lastGoodLobby).TotalSeconds<2)return;
        if(!snap.LcuConnected&&eventFeed){eventFeed=false;State();}
        PublishLive(snap,false);
      }catch(Exception ex){
        if(debugMode)Program.Log("PollLive: "+ex.GetType().Name);
      }finally{liveBusy=false;}
    }
    void PublishLive(LiveSnapshot snap,bool forceState){
      // The game API can briefly time out while changing display mode. Keep
      // the inventory while LCU still confirms the same active game.
      retryGame=liveConnected&&phase=="InProgress"&&snap.Phase==phase&&snap.LcuConnected&&!snap.LiveConnected&&
        (DateTime.UtcNow-lastGoodGame).TotalSeconds<3.5;
      if(retryGame)return;
      if(snap.LiveConnected)lastGoodGame=DateTime.UtcNow;
      bool selecting=snap.Phase=="ChampSelect"&&snap.LcuConnected;
      if(selecting&&phase!="ChampSelect")suppressed=false;
      if(selecting){
        if(snap.Team.Count==0&&snap.Bench.Count==0)return;
        lastGoodLobby=DateTime.UtcNow;
      }
      if(phase=="ChampSelect"&&!selecting){
        lastPush=DateTime.MinValue;
        if(autoPopup)HideFloat(false);
        suppressed=false;
      }
      bool stateChanged=forceState||snap.LcuConnected!=lcuConnected||snap.LiveConnected!=liveConnected||snap.Phase!=phase||snap.GameMode!=gameMode;
      lcuConnected=snap.LcuConnected;liveConnected=snap.LiveConnected;phase=snap.Phase;gameMode=snap.GameMode;gameTime=snap.GameTime;
      if(stateChanged){
        if(!lcuConnected&&accountKey!="")ForgetPlayer();
        if(InMatchPhase()){historyRevision++;nextHistory=DateTime.MinValue;}
        if(!InMatchPhase())nextAccount=DateTime.MinValue;
        if(options.lobbyCorner!="same")ApplyOverlayLayout(false);
        if(debugMode)Program.Log("Live state lcu="+lcuConnected+" live="+liveConnected+" phase="+phase+" mode="+gameMode);
        State();
      }
      var payload=new{type="live",measure=Program.Test,source=snap.Source,phase=snap.Phase,gameMode=snap.GameMode,gameTime=snap.GameTime,
        mine=snap.Mine,gold=snap.Gold,inventory=snap.MyItems,dead=snap.Dead,team=snap.Team,bench=snap.Bench,enemies=snap.Enemies,allies=snap.Allies,inhibitors=snap.Inhibitors};
      latestLive=payload;hasRoster=selecting&&snap.Team.Count>0;
      string digest=Program.Json.Serialize(new{snap.Source,snap.Phase,snap.Mine,snap.Gold,snap.MyItems,snap.Dead,snap.Team,snap.Bench,snap.Enemies,snap.Inhibitors});
      if(digest!=lastLiveDigest||(snap.LiveConnected&&++liveTicks%6==0)){
        lastLiveDigest=digest;
        overlay.Send(payload);Send(payload);
      }
      if(selecting&&options.autoLobby&&!suppressed&&!Program.Test){
        Rectangle area;
        if(Win.PanelScene(out area,true)=="lobby"){
          if(area!=clientArea){clientArea=area;if(options.overlayCorner!="free")ApplyOverlayLayout(false);}
          lastScene="lobby";ShowFloat(true);
        }
      }
    }
    async void Scan(bool auto){
      if(!overlay.Ready||Program.Test||closing)return;
      var now=DateTime.UtcNow;
      if(working||awaitingFrame!=0&&(now-sentFrameAt).TotalMilliseconds<600){
        if(!auto)manualPending=true;
        return;
      }
      if(manualPending){manualPending=false;auto=false;}
      Rectangle r;
      string scene=Win.Scene(out r);
      if(scene==""){
        if(!auto){
          var active=overlay.Visible?overlay:(Surface)this;
          active.Send(new{type="toast",text="Mở cửa sổ LoL, rồi nhấn "+Shortcut(1)+". Bạn cũng có thể nhập ảnh trong So sánh."});
        }
        return;
      }
      if(!auto&&scene!=currentScene){
        currentScene=scene;lastLivePoll=DateTime.MinValue;CancelCapture();
      }
      if(!auto&&scene=="lobby"&&lcuConnected&&phase=="ChampSelect"&&hasRoster){
        // Alt+F9 can restore the known roster without hiding the panel for a screenshot.
        if(r!=clientArea){clientArea=r;if(options.overlayCorner!="free")ApplyOverlayLayout(false);}
        lastScene=scene;ClearBadges();overlay.Send(latestLive);ShowFloat();
        lastLivePoll=DateTime.MinValue;if(!liveBusy)PollLive();
        return;
      }
      if(auto&&scene!="game")return;
      if(scene!=lastScene){lastScene=scene;noCards=0;ClearBadges();}
      if(!auto)suppressed=false;
      if(scene=="lobby")ClearBadges();
      working=true;
      int revision=captureFrame;
      var clock=Stopwatch.StartNew();
      bool wasVisible=overlay.Visible;
      try{
        if(!auto&&wasVisible){overlay.Hide();await Task.Delay(16);}
        Rectangle current;
        if(Win.Scene(out current)!=scene||current!=r)return;
        var image=await Task.Run(()=>grabber.Capture(r,scene,auto));
        if(closing||IsDisposed||revision!=captureFrame||Win.Scene(out current)!=scene||current!=r)return;
        if(!auto&&scene=="lobby")ShowFloat();
        if(image==null){Miss();return;}
        if(image.Same)return;
        automaticCapture=auto;captureClock=clock;
        capturedArea=r;
        sentFrameAt=DateTime.UtcNow;
        awaitingFrame=++captureFrame;
        overlay.Send(new{type="capture",frame=captureFrame,value=image.Image,fraction=image.Fraction,scene=scene,automatic=auto});
      }catch(Exception ex){
        Program.Log(ex.Message);
        if(!auto)Send(new{type="toast",text="Không chụp được cửa sổ. Hãy thử chế độ không viền."});
      }finally{
        working=false;
        if(closing)grabber.Dispose();
        else if(!auto&&wasVisible&&!suppressed)ShowFloat();
        if(manualPending&&awaitingFrame==0&&!closing){manualPending=false;Scan(false);}
      }
    }
    void Schedule(){
      next=options.hours>0?DateTime.UtcNow.AddHours(options.hours):DateTime.MaxValue;
    }
    async void CheckUpdates(){
      if(checking)return;
      checking=true;kind="running";State();
      try{
        int code=await Task.Run(()=>RunUpdate());
        if(IsDisposed)return;
        releaseFailed=File.Exists(Path.Combine(Program.Profile,"Cache","release-error.txt"));
        kind=code==10?"new":code==0?"latest":code==20?"wait":"error";
        check=DateTime.Now.ToString("HH:mm dd/MM/yyyy");
        string marker=Path.Combine(Program.Root,"pending.txt");
        if(File.Exists(marker))available=File.ReadAllText(marker).Trim();
        if(code==10){
          if(InMatchPhase()){pendingUpdateReload=true;}
          else{Send(new{type="updated"});overlay.Send(new{type="updated"});}
        }
        if(available!="")Send(new{type="toast",text="Đã tải bản "+available+". Mở lại ứng dụng để cập nhật."});
      }catch(Exception ex){Program.Log(ex.Message);kind="error";}
      finally{checking=false;Schedule();if(!IsDisposed)State();}
    }
    int RunUpdate(){
      var proc=new ProcessStartInfo(Path.Combine(Program.Root,"python","python.exe"),"-B -X utf8 tools\\update.py");
      proc.WorkingDirectory=Program.Root;
      proc.UseShellExecute=false;proc.CreateNoWindow=true;
      proc.EnvironmentVariables["ARAM_DATA_CACHE"]=Path.Combine(Program.Profile,"Cache");
      using(var job=Process.Start(proc)){
        if(!job.WaitForExit(600000)){job.Kill();return 1;}
        return job.ExitCode;
      }
    }
    void TestCardBadges(){
      var sample=new CardInfo{x=.50,y=.29,step=.19,verdict="best",label="S  ·  Ưu tiên",
        summary="72,0%   +12,9 pp",stats="#1/47   400.939 trận"};
      var game=new Rectangle(-1920,0,1920,1080);
      var pos=sample.Position(game);
      if(pos.IsEmpty||!game.Contains(pos)||pos.Left+pos.Width/2!=-960)throw new Exception("Card position failed");
      using(var badge=new CardBadge()){
        badge.Present(sample,"",pos,95);
        using(var img=new Bitmap(pos.Width,pos.Height))badge.DrawToBitmap(img,new Rectangle(Point.Empty,pos.Size));
        if((Win.GetWindowLong(badge.Handle,-20)&0x08000020)!=0x08000020)throw new Exception("Card hit test failed");
      }
      Program.Log("PASS card geometry and click-through. OCR "+ocrLanguages);
    }
    async Task SelfTest(){
      var focusTest=new FocusDelay();
      var now=DateTime.UtcNow;
      if(focusTest.ShouldHide(now,true,false)||focusTest.ShouldHide(now.AddMilliseconds(140),true,false)||
         focusTest.ShouldHide(now.AddMilliseconds(300),true,true)||focusTest.ShouldHide(now.AddMilliseconds(380),true,false)||
         focusTest.ShouldHide(now.AddMilliseconds(940),true,false)||!focusTest.ShouldHide(now.AddMilliseconds(1200),true,false)||
         focusTest.ShouldHide(now.AddMilliseconds(1250),true,true))
        throw new Exception("Unexpected selection overlay hide during focus handoff");
      var tls=System.Net.ServicePointManager.SecurityProtocol;
      if(tls!=System.Net.SecurityProtocolType.SystemDefault&&(tls&System.Net.SecurityProtocolType.Tls12)==0)
        throw new Exception("Outdated .NET protocol defaults for League Client");
      Program.Log("HTTPS protocol "+tls);
      TestCardBadges();
      TestMatchHistory();
      var samplePlayer=new {riotId="Local",team="ORDER",championName="Yasuo",isDead=true,items=new[]{new{itemID=3032}}};
      var testSnap=new LiveSnapshot();
      LiveClient.ParseAllGameDataJson(Program.Json.Serialize(new{activePlayer=new{riotId="Local",currentGold=351.75},
        allPlayers=new[]{samplePlayer}}),testSnap);
      if(testSnap.Gold!=351||!testSnap.Dead||testSnap.MyItems.Single()!="3032")throw new Exception("Live inventory failed");
      for(int step=0;(!Ready||!overlay.Ready)&&step<120;step++)await Task.Delay(100);
      if(!Ready||!overlay.Ready)throw new Exception("WebView chưa sẵn sàng");
      string title=await Web.CoreWebView2.ExecuteScriptAsync("document.querySelector('h1').textContent");
      Program.Log("Main "+title);
      if(!title.Contains("Yasuo"))throw new Exception("Missing champion");
      string images=await Web.CoreWebView2.ExecuteScriptAsync("document.querySelector('.splash').naturalWidth");
      for(int i=0;images=="0"&&i<30;i++){
        await Task.Delay(100);
        images=await Web.CoreWebView2.ExecuteScriptAsync("document.querySelector('.splash').naturalWidth");
      }
      if(images=="0")throw new Exception("Missing assets");
      await Web.CoreWebView2.ExecuteScriptAsync("document.querySelector('[data-act=settings]').click();document.querySelector('#auto').value='1';document.querySelector('#auto').dispatchEvent(new Event('change',{bubbles:true}));");
      await Task.Delay(200);
      if(!options.detect)throw new Exception("Settings bridge failed");
      options.detect=false;
      await Web.CoreWebView2.ExecuteScriptAsync("document.querySelector('.close').click()");
      Program.Log("Assets and settings bridge verified");
      keys=true;
      WindowState=FormWindowState.Minimized;
      Win.SendMessage(Handle,0x0312,8,0);await Task.Delay(200);
      string mini=await overlay.Web.CoreWebView2.ExecuteScriptAsync("document.querySelector('.mini-hero').innerText");
      Program.Log("Overlay "+mini);
      if(!overlay.Visible||!mini.Contains("Yasuo"))throw new Exception("Missing overlay");
      string stats=await overlay.Web.CoreWebView2.ExecuteScriptAsync(
        "document.querySelector('.mini-list .aug-row').innerText");
      Program.Log("Overlay stats "+stats);
      if(!stats.Contains("%")||!stats.Contains("pp")||!stats.Contains("trận"))
        throw new Exception("Missing augment statistics");
      string compare=await overlay.Web.CoreWebView2.ExecuteScriptAsync(
        "document.querySelector('[data-act=compare]').click();"+
        "for(let i=0;i<3;i++){document.querySelector('[data-act=add]').click()}"+
        "document.querySelector('.picked.best .stat').innerText");
      Program.Log("Comparison "+compare);
      if(!compare.Contains("thắng")||!compare.Contains("%"))
        throw new Exception("Missing best augment");
      await overlay.Web.CoreWebView2.ExecuteScriptAsync("document.querySelector('[data-act=clear]').click();document.querySelector('.close').click()");
      // Verify LCU ChampSelect & Live Client 2999 parsing + UI integration using mock payloads.
      var csSnap=new LiveSnapshot{LcuConnected=true,Source="lcu",Phase="ChampSelect",GameMode="KIWI"};
      LiveClient.ParseChampSelectJson("{\"localPlayerCellId\":1,\"myTeam\":[{\"cellId\":1,\"championId\":157},{\"cellId\":2,\"championId\":222},{\"cellId\":3,\"championId\":103},{\"cellId\":4,\"championId\":51}],\"benchChampions\":[{\"championId\":54},{\"championId\":12}]}",csSnap);
      if(csSnap.Mine!="157"||csSnap.Team.Count!=4||csSnap.Bench.Count!=2)throw new Exception("LCU ChampSelect parse failed");
      Send(new{type="live",source=csSnap.Source,phase=csSnap.Phase,gameMode=csSnap.GameMode,gameTime=0,mine=csSnap.Mine,team=csSnap.Team,bench=csSnap.Bench,enemies=new object[0],allies=new object[0],inhibitors=new object[0]});
      await Task.Delay(200);
      string lobbyText=await Web.CoreWebView2.ExecuteScriptAsync("document.querySelector('.home-lobby')?document.querySelector('.home-lobby').innerText:''");
      Program.Log("LobbyMock "+lobbyText);
      if(!lobbyText.Contains("Gợi ý theo bậc")||!lobbyText.Contains("Alistar")||lobbyText.Contains("Thiếu Đỡ đòn"))throw new Exception("Missing tier-based bench ranking");
      var liveSnap=new LiveSnapshot{LiveConnected=true,Source="live",Phase="InProgress",GameMode="ARAM"};
      LiveClient.ParseAllGameDataJson("{\"gameData\":{\"gameTime\":600,\"gameMode\":\"ARAM\"},\"activePlayer\":{\"riotId\":\"Me#VN\"},\"allPlayers\":[{\"riotId\":\"Me#VN\",\"team\":\"ORDER\",\"rawChampionName\":\"game_character_displayname_Yasuo\",\"items\":[]},{\"riotId\":\"E1#VN\",\"team\":\"CHAOS\",\"rawChampionName\":\"game_character_displayname_Soraka\",\"items\":[{\"itemID\":3165}]},{\"riotId\":\"E2#VN\",\"team\":\"CHAOS\",\"rawChampionName\":\"game_character_displayname_Vladimir\",\"items\":[{\"itemID\":3165}]},{\"riotId\":\"E3#VN\",\"team\":\"CHAOS\",\"rawChampionName\":\"game_character_displayname_Ahri\",\"items\":[{\"itemID\":3089}]}],\"events\":{\"Events\":[{\"EventName\":\"InhibKilled\",\"EventTime\":500,\"InhibKilled\":\"Barracks_T2_C1\"}]}}",liveSnap);
      if(liveSnap.Enemies.Count!=3||liveSnap.Inhibitors.Count!=1)throw new Exception("LiveClient 2999 parse failed");
      Send(new{type="live",source=liveSnap.Source,phase=liveSnap.Phase,gameMode=liveSnap.GameMode,gameTime=liveSnap.GameTime,mine=liveSnap.Mine,team=liveSnap.Team,bench=liveSnap.Bench,enemies=liveSnap.Enemies,allies=liveSnap.Allies,inhibitors=liveSnap.Inhibitors});
      await Task.Delay(200);
      string liveText=await Web.CoreWebView2.ExecuteScriptAsync("(document.querySelector('.inhib-strip')?.innerText||'')+' | '+(document.querySelector('.counter-box')?.innerText||'')");
      Program.Log("LiveMock "+liveText);
      if(!liveText.Contains("Nhà lính địch")||!liveText.Contains("Chống hồi máu"))throw new Exception("Missing live inhib/counter UI");
      await TestOverlayLatency();
      Win.SendMessage(Handle,0x0312,10,0);
      if((Win.GetWindowLong(overlay.Handle,-20)&32)==0)throw new Exception("Click-through failed");
      Win.SendMessage(Handle,0x0312,10,0);
      Win.SendMessage(Handle,0x0312,8,0);
      if(overlay.Visible)throw new Exception("Hide failed");
      if(Program.CheckClient)await CheckConnectedClient();
      Program.Log("PASS");
      Close();
    }
  }
}

using System;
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

namespace AramVn {
  static class Program {
    public static readonly string Root=AppDomain.CurrentDomain.BaseDirectory;
    public static readonly string Profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ARAMMayhemVN");
    public static bool Test;
    public static readonly JavaScriptSerializer Json=new JavaScriptSerializer{MaxJsonLength=24000000};
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [STAThread] static void Main(string[] args) {
      Test=args.Contains("--self-test");
      try {SetProcessDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){}
      Application.EnableVisualStyles();
      Application.SetCompatibleTextRenderingDefault(false);
      Directory.CreateDirectory(Profile);
      bool first;
      using(var guard=new Mutex(true,Test?"Local\\AramMayhemVN_Test":"Local\\AramMayhemVN",out first)) {
        if(!first) {MessageBox.Show("Ứng dụng đã mở. Dùng Alt + F8 để bật hoặc ẩn lớp phủ.","ARAM Mayhem VN");return;}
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
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hwnd,int n);
    [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr hwnd,int n,int value);
    [DllImport("user32.dll")] public static extern bool ReleaseCapture();
    [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hwnd,int msg,int a,int b);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int w,int h,uint flags);
    public static string Scene(out Rectangle region) {
      var fg=GetForegroundWindow();
      var cls=new StringBuilder(128);
      var title=new StringBuilder(256);
      GetClassName(fg,cls,128);
      GetWindowText(fg,title,256);
      Point p=new Point(0,0);
      region=Rectangle.Empty;
      string type="";
      if(cls.ToString()=="RiotWindowClass")type="game";
      if(cls.ToString()=="RCLIENT" && (title.ToString().Contains("League of Legends")||title.ToString().Contains("Liên Minh Huyền Thoại")))type="lobby";
      if(type==""||!GetClientRect(fg,out region)||!ClientToScreen(fg,ref p))return "";
      region.Location=p;
      if(region.Width<640||region.Height<360||!SystemInformation.VirtualScreen.Contains(region))return "";
      return type;
    }
    public static string Capture(Rectangle r,string scene,bool auto) {
      int width=Math.Min(1440,r.Width),height=(int)Math.Round((double)r.Height*width/r.Width);
      using(var src=new Bitmap(r.Width,r.Height,PixelFormat.Format24bppRgb))
      using(var dst=new Bitmap(width,height,PixelFormat.Format24bppRgb)){
        using(var g=Graphics.FromImage(src))g.CopyFromScreen(r.Location,Point.Empty,r.Size,CopyPixelOperation.SourceCopy);
        using(var g=Graphics.FromImage(dst))g.DrawImage(src,0,0,width,height);
        if(auto&&scene=="game"&&!HasCardTops(dst))return null;
        using(var buffer=new MemoryStream()) {
          dst.Save(buffer,ImageFormat.Jpeg);
          return "data:image/jpeg;base64,"+Convert.ToBase64String(buffer.GetBuffer(),0,(int)buffer.Length);
        }
      }
    }
    static bool HasCardTops(Bitmap b) {
      int step=(int)(b.Height*.342);
      for(int y=b.Height/10;y<b.Height*.45;y+=3) {
        int count=0;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++) {
          int x=b.Width/2+step*i+j*step/6;
          if(x<0||x>=b.Width)continue;
          Color c=b.GetPixel(x,y);
          if(c.R+c.G*2+c.B>425)count++;
        }
        if(count>=7)return true;
      }
      return false;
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
    public bool detect=false;
  }
  class Main:Surface {
    readonly Surface overlay=new Surface(true);
    readonly Timer timer=new Timer{Interval=1000};
    readonly string config=Path.Combine(Program.Profile,"options.json");
    Options options=new Options();
    DateTime next=DateTime.MaxValue;
    string kind="idle",check="",available="",lastScene="";
    bool releaseFailed;
    bool locked, checking, working, keys, autoPopup, suppressed;
    int noCards;
    DateTime lastCapture=DateTime.MinValue;
    public Main():base(false){
      if(!Program.Test&&File.Exists(config)){
        try{options=Program.Json.Deserialize<Options>(File.ReadAllText(config))??new Options();}
        catch(Exception e){Program.Log(e.Message);}
      }
      var area=Screen.PrimaryScreen.WorkingArea;
      double scale=DeviceDpi/96.0;
      Width=Math.Min(area.Width,(int)(1370*scale));
      Height=Math.Min(area.Height,(int)(960*scale));
      Location=new Point(area.X+(area.Width-Width)/2,area.Y+(area.Height-Height)/2);
      MinimumSize=new Size(730,500);
      overlay.Size=new Size((int)(390*scale),Math.Min(area.Height,(int)(625*scale)));
      var pos=new Point(options.x,options.y);
      if(options.x==int.MinValue||!Screen.AllScreens.Any(s=>s.WorkingArea.Contains(new Rectangle(pos,overlay.Size))))
        pos=new Point(area.Right-overlay.Width-15,area.Y+Math.Min(90,(area.Height-overlay.Height)/2));
      overlay.Location=pos;
      if(Program.Test){Opacity=0;overlay.Opacity=0;options.hours=0;}
      else overlay.Opacity=Math.Min(1,Math.Max(.65,options.opacity*.01));
      Receive=message=>HandleMessage(message,this);
      overlay.Receive=message=>HandleMessage(message,overlay);
      overlay.FormClosing+=(s,e)=>{if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;HideFloat();}};
      FormClosed+=(s,e)=>{
        timer.Stop();
        for(int i=8;i<=10;i++)Win.UnregisterHotKey(Handle,i);
        SaveOptions();overlay.Dispose();
      };
      timer.Tick+=(s,e)=>Tick();
      Shown+=async(s,e)=>{
        try{
          var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Profile,Program.Test?"WebTest":"Web"));
          await Start(env);
          overlay.CreateControl();
          var handle=overlay.Handle;
          await overlay.Start(env);
          if(Program.Test){await SelfTest();return;}
          keys=true;
          for(int i=8;i<=10;i++)keys &= Win.RegisterHotKey(Handle,i,0x4001,(uint)(0x70+i-1));
          if(options.hours>0)next=DateTime.UtcNow.AddSeconds(3);
          timer.Start();
          State();
          if(!keys)Send(new{type="toast",text="Một phím tắt đã được chương trình khác sử dụng."});
        }catch(Exception ex){Program.Error(ex);Close();}
      };
    }
    void SaveOptions(){
      if(Program.Test)return;
      options.x=overlay.Left;options.y=overlay.Top;
      try{File.WriteAllText(config,Program.Json.Serialize(options));}catch(Exception e){Program.Log(e.Message);}
    }
    void State(){
      var state=new{type="state",version=typeof(Main).Assembly.GetName().Version.ToString(3),kind=kind,interval=options.hours,opacity=options.opacity,detect=options.detect,
        @checked=check,overlay=overlay.Visible,locked=locked,keys=keys,available=available,releaseFailed=releaseFailed};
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
      if(explicitHide)suppressed=true;
      overlay.Hide();autoPopup=false;
      if(explicitHide&&locked){locked=false;overlay.ClickThrough(false);}
      State();
    }
    void Toggle(){
      if(overlay.Visible)HideFloat();else ShowFloat();
    }
    void Lock(){
      if(!keys||!overlay.Visible)return;
      locked=!locked;
      overlay.ClickThrough(locked);State();
    }
    protected override void WndProc(ref Message msg){
      if(msg.Msg==0x0312) {
        switch(msg.WParam.ToInt32()){
          case 8:Toggle();break;
          case 9:Scan(false);break;
          case 10:Lock();break;
        }
      }
      base.WndProc(ref msg);
    }
    void HandleMessage(string msg,Surface from){
      int n;
      if(msg=="ready"){State();return;}
      if(msg=="toggle")Toggle();
      if(msg=="hide")HideFloat();
      if(msg=="drag"&&from==overlay&&!locked){
        Win.ReleaseCapture();Win.SendMessage(overlay.Handle,0xA1,2,0);SaveOptions();
      }
      if(msg=="scan"&&!Program.Test)from.Send(new{type="toast",text="Chuyển sang LoL và nhấn Alt + F9 để quét ba lõi."});
      if(msg=="update"&&!Program.Test)CheckUpdates();
      if(msg=="found"){noCards=0;ShowFloat(true);}
      if(msg=="miss")Miss();
      if(msg.StartsWith("interval:")&&int.TryParse(msg.Substring(9),out n)&&new[]{0,1,3,6,12,24}.Contains(n)){
        options.hours=n;SaveOptions();Schedule();State();
      }
      if(msg.StartsWith("opacity:")&&int.TryParse(msg.Substring(8),out n)&&n>=65&&n<=100){
        options.opacity=n;overlay.Opacity=n*.01;overlay.ClickThrough(locked);SaveOptions();State();
      }
      if(msg=="auto:1"||msg=="auto:0"){
        options.detect=msg=="auto:1";
        if(!options.detect&&autoPopup)HideFloat();
        SaveOptions();State();
      }
    }
    void Miss(){
      if(++noCards==3){
        suppressed=false;
        if(autoPopup){HideFloat(false);overlay.Send(new{type="reset"});}
      }
    }
    void Tick(){
      if(DateTime.UtcNow>=next&&!checking)CheckUpdates();
      if(options.detect&&!working)Scan(true);
    }
    async void Scan(bool auto){
      if(working||!overlay.Ready||Program.Test)return;
      Rectangle r;
      string scene=Win.Scene(out r);
      if(auto&&scene==""){
        if(Win.GetForegroundWindow()!=overlay.Handle)Miss();
        return;
      }
      if(auto&&(DateTime.UtcNow-lastCapture).TotalMilliseconds<1300)return;
      if(scene==""){
        var active=overlay.Visible?overlay:(Surface)this;
        active.Send(new{type="toast",text="Mở cửa sổ LoL, rồi nhấn Alt + F9. Bạn cũng có thể nhập ảnh trong So sánh."});return;
      }
      if(scene!=lastScene){lastScene=scene;noCards=0;}
      working=true;
      lastCapture=DateTime.UtcNow;
      bool wasVisible=overlay.Visible;
      try{
        if(!auto&&wasVisible){overlay.Hide();await Task.Delay(95);}
        if(auto&&Win.GetForegroundWindow()==overlay.Handle)return;
        var image=await Task.Run(()=>Win.Capture(r,scene,auto));
        if(IsDisposed)return;
        if(!auto)ShowFloat();
        if(image==null){Miss();return;}
        overlay.Send(new{type="capture",value=image,scene=scene,automatic=auto});
      }catch(Exception ex){
        Program.Log(ex.Message);
        if(!auto)Send(new{type="toast",text="Không chụp được cửa sổ. Hãy thử chế độ không viền."});
      }finally{working=false;if(!IsDisposed&&!auto&&wasVisible)ShowFloat();}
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
          Send(new{type="updated"});overlay.Send(new{type="updated"});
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
    async Task SelfTest(){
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
      Win.SendMessage(Handle,0x0312,10,0);
      if((Win.GetWindowLong(overlay.Handle,-20)&32)==0)throw new Exception("Click-through failed");
      Win.SendMessage(Handle,0x0312,10,0);
      Win.SendMessage(Handle,0x0312,8,0);
      if(overlay.Visible)throw new Exception("Hide failed");
      Program.Log("PASS");
      Close();
    }
  }
}

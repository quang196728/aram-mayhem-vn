using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Threading.Tasks;

namespace AramVn {
  partial class Main {
    // Self-test only. Measure up to WebView layout or the positioning of native
    // labels. No real screen capture, game, OCR, network or monitor refresh here.
    TaskCompletionSource<string> probeDone;
    async Task<double> Measure(string expected,Action start){
      probeDone=new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
      var result=probeDone.Task;
      var clock=Stopwatch.StartNew();
      start();
      if(await Task.WhenAny(result,Task.Delay(4000))!=result)throw new Exception("Timeout waiting for "+expected);
      clock.Stop();
      if(!result.Result.Contains(expected))throw new Exception("Expected "+expected+", received "+result.Result);
      probeDone=null;
      await Task.Delay(35);
      return clock.Elapsed.TotalMilliseconds;
    }
    static void Report(string name,List<double> ms){
      var sorted=ms.Skip(1).OrderBy(v=>v).ToArray();
      Program.Log(string.Format("Mock {0} ms (first / median / max) {1:F1} / {2:F1} / {3:F1}",
        name,ms[0],sorted[sorted.Length/2],ms.Max()));
    }
    async Task TestOverlayLatency(){
      var inGame=new LiveSnapshot{LiveConnected=true,LcuConnected=true,Source="live",Phase="InProgress",Mine="157",Gold=500};
      PublishLive(inGame,false);
      var old=latestLive;
      PublishLive(new LiveSnapshot{LcuConnected=true,Phase="InProgress"},false);
      if(!retryGame||!liveConnected||latestLive!=old)throw new Exception("Temporary timeout cleared the build");
      PublishLive(new LiveSnapshot{LcuConnected=true,Phase="None"},false);
      if(retryGame||liveConnected||latestLive==old)throw new Exception("Game state survived the end of a match");
      await Task.Delay(100);
      var samples=new List<double>();
      for(int i=0;i<10;i++){
        int mine=i%2==0?103:157;
        var data=new{localPlayerCellId=1,myTeam=new[]{new{cellId=1,championId=mine},new{cellId=2,championId=51}},
          benchChampions=new[]{new{championId=12},new{championId=54}}};
        string packet=Program.Json.Serialize(new object[]{8,"OnJsonApiEvent_lol-champ-select_v1_session",
          new{uri="/lol-champ-select/v1/session",eventType="Update",data=data}});
        samples.Add(await Measure(mine==103?"Ahri":"Yasuo",()=>PublishLive(LeagueEvents.ParseEvent(packet),false)));
      }
      Report("LCU to layout",samples);
      // Normal compact mode processes game frames while the side panel is hidden.
      overlay.Hide();
      options.cards="smart";options.ocr=false;State();
      string version=Program.Json.Deserialize<string>(await overlay.Web.CoreWebView2.ExecuteScriptAsync("ARAM.version"));
      string[] keys={"1058","1080","1333","3081"};
      capturedArea=new Rectangle(0,0,1440,810);
      using(var bmp=new Bitmap(1440,503,PixelFormat.Format24bppRgb)){
        using(var g=Graphics.FromImage(bmp))g.Clear(Color.WhiteSmoke);
        if(grabber.Encode(bmp,capturedArea,true)!=null)throw new Exception("Bright map mistaken for cards");
        using(var g=Graphics.FromImage(bmp)){
          g.Clear(Color.FromArgb(19,30,42));
          g.FillRectangle(Brushes.WhiteSmoke,0,145,1440,13);
        }
        if(grabber.Encode(bmp,capturedArea,true)!=null)throw new Exception("An unbroken map edge is not a row of cards");
        for(int count=3;count<=4;count++){
          foreach(float scale in new[]{.70f,.80f,.95f,1f,1.10f,1.20f,1.26f}){
            using(var g=Graphics.FromImage(bmp)){
              g.Clear(Color.FromArgb(5,15,22));
              float gap=277*scale;
              for(int i=0;i<count;i++)
                g.FillRectangle(Brushes.White,720+(i-(count-1)*.5f)*gap-.4f*gap,145,.8f*gap,gap*.04f);
            }
            int seen,y;
            if(!FrameGrabber.FindTop(bmp,810,out seen,out y)||seen!=count)
              throw new Exception("Wrong hand geometry at "+scale+" / "+count);
          }
          samples.Clear();
          for(int j=0;j<8;j++){
            using(var g=Graphics.FromImage(bmp))
            using(var background=new SolidBrush(Color.FromArgb(2,16,18))){
              g.Clear(Color.FromArgb(9,10,27));
              const float d=277;
              for(int i=0;i<count;i++){
                float cx=720+(i-(count-1)*.5f)*d;
                g.FillRectangle(background,cx-.42f*d,145,.84f*d,d*1.41f);
                g.FillRectangle(Brushes.White,cx-.4f*d,145,.8f*d,11);
                using(var img=Image.FromFile(Path.Combine(Program.Root,"app","art",version,"augments",keys[(j+i)%keys.Length]+".png")))
                  g.DrawImage(img,cx-.2185f*d,145+.1005f*d,.437f*d,.437f*d);
              }
            }
            samples.Add(await Measure("cards"+count,()=>{
              var frame=grabber.Encode(bmp,capturedArea,true);
              if(frame==null||frame.Same)throw new Exception("Skipped new hand");
              overlay.Send(new{type="capture",frame=++captureFrame,value=frame.Image,fraction=frame.Fraction,scene="game",automatic=true});
            }));
            var duplicate=grabber.Encode(bmp,capturedArea,true);
            if(duplicate==null||(!duplicate.Same&&samples.Last()<320))throw new Exception("Duplicate frame not skipped");
            if(j==7){
              // Only the last card changes. It must invalidate the signature immediately.
              using(var g=Graphics.FromImage(bmp))
                g.FillRectangle(Brushes.White,720+(count-1)*277/2-30,215,60,50);
              var reroll=grabber.Encode(bmp,capturedArea,true);
              if(reroll==null||reroll.Same)throw new Exception("Missed reroll");
            }
          }
          Report("bitmap to "+count+" labels",samples);
        }
        // Windows OCR is off. Here only the title changes, including a frame
        // with no legible title. The two ability augments have identical art.
        overlay.Send(new{type="endHand"});
        samples.Clear();
        foreach(string expected in new[]{"Bắn Liên Hoàn","","Phân Chia Kỹ Năng","Bắn Liên Hoàn","Phân Chia Kỹ Năng"}){
          using(var g=Graphics.FromImage(bmp))
          using(var bg=new SolidBrush(Color.FromArgb(2,16,18)))
          using(var font=new Font("Georgia",17,FontStyle.Bold,GraphicsUnit.Pixel))
          using(var fmt=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center}){
            g.Clear(Color.FromArgb(9,10,27));
            g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            int center=443;
            foreach(string key in new[]{"1058","2055","1333"}){
              g.FillRectangle(bg,center-116,145,232,345);
              g.FillRectangle(Brushes.White,center-111,145,222,11);
              using(var image=Image.FromFile(Path.Combine(Program.Root,"app","art",version,"augments",key+".png")))
                g.DrawImage(image,center-60,173,121,121);
              center+=277;
            }
            g.DrawString(expected,font,Brushes.White,new RectangleF(610,317,220,32),fmt);
          }
          samples.Add(await Measure(expected==""?",,":expected,()=>{
            var frame=grabber.Encode(bmp,capturedArea,true);
            if(frame==null||frame.Same)throw new Exception("Title-only change was skipped");
            overlay.Send(new{type="capture",frame=++captureFrame,value=frame.Image,fraction=frame.Fraction,scene="game",automatic=true});
          }));
        }
        Report("offline same-icon reroll",samples);
      }
      ClearBadges();
      ShowFloat();
      await overlay.Web.CoreWebView2.ExecuteScriptAsync("document.querySelector('[data-act=clear]')?.click();document.querySelector('.close')?.click()");
    }
  }
}

using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace AramVn {
  public class CardInfo {
    public double x,y,step;
    public string verdict,label,summary,stats,name,grade,slot,layout,advice;
    public bool contrast;
    public string[] items;
    public Rectangle Position(Rectangle game){
      if(!(x>.01&&x<.99&&y>.04&&y<.8&&step>.06&&step<.52))return Rectangle.Empty;
      double gap=game.Width*step;
      int w=(int)Math.Min(440,gap*.835);
      if(w<116)return Rectangle.Empty;
      int h=Math.Max(39,(int)(w*(layout=="large" ? .225:.19)));
      // Stay below the icon, with the bottom above the printed title.
      int top=(int)Math.Round(game.Height*y+gap*.301)-h;
      int left=(int)Math.Round(game.Width*x)-w/2;
      if(top<0||top+h>game.Height||left<0||left+w>game.Width)return Rectangle.Empty;
      return new Rectangle(game.X+left,game.Y+top,w,h);
    }
  }
  public class CardPacket {
    public int frame;
    public bool preview;
    public string version;
    public CardInfo[] cards;
  }
  public class TitleRequest {
    public int token;
    public string[] crops;
  }

  // Independent small topmost windows. They never activate or take mouse input.
  sealed class CardBadge:Form {
    CardInfo data;
    bool expanded;
    public void Expand(bool value){
      if(expanded==value)return;
      expanded=value;Invalidate();
    }
    readonly List<Bitmap> items=new List<Bitmap>();
    string itemKey="";
    int renderedOpacity=-1;
    protected override bool ShowWithoutActivation {get{return true;}}
    protected override CreateParams CreateParams {
      get {
        var cp=base.CreateParams;
        cp.ExStyle|=0x08000000|0x00080000|0x00000080|0x00000020;
        return cp;
      }
    }
    public CardBadge(){
      ShowInTaskbar=false;TopMost=true;AutoScaleMode=AutoScaleMode.None;
      StartPosition=FormStartPosition.Manual;FormBorderStyle=FormBorderStyle.None;
      BackColor=Color.FromArgb(12,15,28);DoubleBuffered=true;
    }
    void ClearItems(){foreach(var item in items)item.Dispose();items.Clear();}
    protected override void Dispose(bool disposing){if(disposing)ClearItems();base.Dispose(disposing);}
    public void Present(CardInfo info,string version,Rectangle pos,int opacity){
      string key=version+":"+string.Join(",",info.items??new string[0]);
      if(Visible&&data!=null&&Bounds==pos&&key==itemKey&&renderedOpacity==opacity&&
        data.layout==info.layout&&data.advice==info.advice&&data.contrast==info.contrast&&data.name==info.name&&data.grade==info.grade&&data.slot==info.slot&&data.verdict==info.verdict&&data.label==info.label&&data.summary==info.summary&&data.stats==info.stats)return;
      data=info;renderedOpacity=opacity;
      if(key!=itemKey){
        itemKey=key;ClearItems();
        if(Regex.IsMatch(version??"",@"^\d+\.\d+\.\d+$")){
          foreach(string id in (info.items??new string[0]).Take(3)){
            if(!Regex.IsMatch(id??"",@"^\d{1,8}$"))continue;
            try{
              using(var img=Image.FromFile(Path.Combine(Program.Root,"app","art",version,"items",id+".png")))
                items.Add(new Bitmap(img));
            }catch(IOException){}catch(ArgumentException){}
          }
        }
      }
      Bounds=pos;
      Opacity=Program.Test?0:Math.Min(.99,Math.Max(.65,opacity*.01));
      if(!Visible)Show();
      Win.SetWindowPos(Handle,new IntPtr(-1),pos.X,pos.Y,pos.Width,pos.Height,0x0010);
      Invalidate();
    }
    static void Line(Graphics g,string text,RectangleF area,float size,Color color,bool bold){
      using(var style=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center,
          Trimming=StringTrimming.EllipsisCharacter,FormatFlags=StringFormatFlags.NoWrap})
      using(var brush=new SolidBrush(color))
      using(var font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel))
        g.DrawString(text??"",font,brush,area,style);
    }
    protected override void OnPaint(PaintEventArgs e){
      if(data==null)return;
      var g=e.Graphics;
      g.TextRenderingHint=TextRenderingHint.AntiAliasGridFit;
      int w=ClientSize.Width,h=ClientSize.Height;
      var color=data.verdict=="best"?Color.FromArgb(78,237,183):
        data.verdict=="reroll"?Color.FromArgb(255,139,143):
        data.verdict=="check"?Color.FromArgb(255,202,105):Color.FromArgb(185,173,255);
      if(data.contrast)color=data.verdict=="best"?Color.Cyan:data.verdict=="reroll"?Color.Orange:Color.White;
      using(var bg=new LinearGradientBrush(ClientRectangle,Color.FromArgb(36,color),Color.FromArgb(6,color),90))
        g.FillRectangle(bg,ClientRectangle);
      using(var pen=new Pen(color,data.verdict=="best"||data.contrast?3:1))g.DrawRectangle(pen,0,0,w-1,h-1);
      using(var brush=new SolidBrush(color))g.FillRectangle(brush,0,0,Math.Max(3,w/76),h);
      int reserve=items.Count==0?0:h/2+4;
      for(int i=0;i<items.Count;i++){
        int unit=Math.Min(h/items.Count-1,h/2);
        g.DrawImage(items[i],w-reserve+(reserve-unit)/2,(h-(unit+1)*items.Count)/2+i*(unit+1),unit,unit);
      }
      int left=4;
      bool quick=!expanded&&data.layout!="details"&&!string.IsNullOrEmpty(data.grade);
      string caption=data.label??"";
      if(!string.IsNullOrEmpty(data.grade)){
        left=(int)(h*(quick ? .94f:.74f));
        var tint=data.grade=="S"?Color.FromArgb(255,209,105):data.grade=="A"?Color.FromArgb(102,235,193):
          data.grade=="B"?Color.FromArgb(174,186,255):data.grade=="D"?Color.FromArgb(255,157,162):Color.FromArgb(213,216,228);
        Line(g,data.grade,new RectangleF(4,0,left-4,h),h*(quick ? .62f:.5f),data.contrast?Color.White:tint,true);
        if(quick){
          var row=new RectangleF(left,1,w-left-4-reserve,h*.52f);
          Line(g,data.summary,row,Math.Min(h*.36f,row.Width*.107f),Color.White,true);
          row.Y=h*.50f;row.Height=h*.45f;
          Line(g,data.advice,row,Math.Min(h*.29f,row.Width*.10f),color,true);
          return;
        }
        if(caption.StartsWith(data.grade+" · "))caption=caption.Substring(4);
        if(!string.IsNullOrEmpty(data.name)){
          if(!string.IsNullOrEmpty(data.slot)&&caption.StartsWith(data.slot+" · "))caption=caption.Substring(4);
          caption=(string.IsNullOrEmpty(data.slot)?"":data.slot+" · ")+data.name+" · "+caption;
        }
      }
      var rect=new RectangleF(left,0,w-left-4-reserve,h*.34f);
      Line(g,caption,rect,Math.Min(h*.248f,w*.052f),color,true);
      rect.Y=h*.32f;rect.Height=h*.36f;
      Line(g,data.summary,rect,h*.258f,Color.White,true);
      rect.Y=h*.65f;rect.Height=h*.325f;
      Line(g,data.stats,rect,Math.Min(h*.222f,w*.056f),Color.FromArgb(210,215,236),false);
    }
  }

  partial class Main {
    readonly Queue<int> latencies=new Queue<int>();
    int lastMeasured;
    bool automaticCapture;
    void ReportLatency(Surface to){
      var times=latencies.OrderBy(t=>t).ToArray();
      int n=times.Length;
      to.Send(new{type="timings",count=n,median=n==0?0:times[n/2],p95=n==0?0:times[(int)Math.Ceiling(n*.95)-1]});
    }
    readonly List<CardBadge> badges=new List<CardBadge>();
    readonly Timer badgeTimer=new Timer{Interval=180};
    Rectangle capturedArea;
    int captureFrame,shownFrame;
    DateTime badgeExpiry;
    bool ocrBusy;
    TitleRequest nextTitle;
    Surface nextReader;
    string ocrLanguages="";
    bool ShowingBadges {get{return badgeTimer.Enabled;}}
    void ClearBadges(){
      badgeTimer.Stop();
      foreach(var badge in badges)badge.Hide();
    }
    void CheckBadgeFocus(){
      Rectangle area;
      if(DateTime.UtcNow>=badgeExpiry||Win.Scene(out area)!="game"||area!=capturedArea)
        ClearBadges();
      else foreach(var b in badges)b.Expand((Control.ModifierKeys&Keys.Shift)!=0);
    }
    void PresentCards(string json){
      if(json.Length>8500||suppressed||options.cards=="panel")return;
      try{
        var packet=Program.Json.Deserialize<CardPacket>(json);
        Rectangle area=capturedArea;
        if(packet==null||packet.frame!=captureFrame||packet.frame<shownFrame||packet.cards==null||
          packet.cards.Length<2||packet.cards.Length>4||(!Program.Test&&(Win.Scene(out area)!="game"||area!=capturedArea)))return;
        var bounds=packet.cards.Select(c=>c.Position(area)).ToArray();
        if(bounds.Any(p=>p.IsEmpty))return;
        for(int i=1;i<bounds.Length;i++)if(bounds[i].Left<bounds[i-1].Right)return;
        shownFrame=packet.frame;
        while(badges.Count<packet.cards.Length)badges.Add(new CardBadge());
        for(int i=0;i<badges.Count;i++){
          if(i>=bounds.Length)badges[i].Hide();
          else {
            badges[i].Expand((Control.ModifierKeys&Keys.Shift)!=0);
            badges[i].Present(packet.cards[i],packet.version,bounds[i],options.opacity);
          }
        }
        noCards=0;
        badgeExpiry=DateTime.UtcNow.AddSeconds(options.detect?4:9);
        if(!packet.preview&&automaticCapture&&lastMeasured!=packet.frame){
          lastMeasured=packet.frame;
          latencies.Enqueue((int)captureClock.ElapsedMilliseconds);
          while(latencies.Count>60)latencies.Dequeue();
        }
        if(Program.Test&&probeDone!=null)probeDone.TrySetResult("cards"+bounds.Length+" "+string.Join(",",packet.cards.Select(c=>c.name)));
        else badgeTimer.Start();
        if(debugMode)Program.Log("Capture to "+packet.cards.Length+" labels "+captureClock.ElapsedMilliseconds+" ms / "+area.Width+"x"+area.Height);
      }catch(Exception ex){ClearBadges();if(debugMode)Program.Log("Card labels: "+ex.Message);}
    }
    async void RecognizeTitles(string json,Surface from){
      if(json.Length>180000)return;
      TitleRequest req;
      try{req=Program.Json.Deserialize<TitleRequest>(json);}catch{return;}
      if(req==null)return;
      if(ocrBusy){
        // Keep only the latest pending title request. A superseded frame will
        // be discarded in the WebView even if its OCR returns successfully.
        if(nextTitle!=null&&!nextReader.IsDisposed)
          nextReader.Send(new{type="ocr",token=nextTitle.token,readings=new string[0][]});
        nextTitle=req;nextReader=from;return;
      }
      ocrBusy=true;
      try{
        while(req!=null&&!closing){
          string[][] result=new string[0][];
          if(options.ocr){
            try{result=await Task.Run(()=>CardOcr.Read(req.crops));}
            catch(Exception ex){if(debugMode)Program.Log("OCR: "+ex.GetType().Name);}
          }
          if(!closing&&!from.IsDisposed)from.Send(new{type="ocr",token=req.token,readings=result});
          req=nextTitle;from=nextReader;nextTitle=null;nextReader=null;
        }
      }finally{ocrBusy=false;}
    }
  }
}

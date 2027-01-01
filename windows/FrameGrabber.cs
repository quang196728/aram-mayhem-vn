using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

namespace AramVn {
  // The worker owns both bitmaps. Only a single capture can run at a time.
  sealed class FrameGrabber:IDisposable {
    Bitmap source,reduced;
    readonly MemoryStream encoded=new MemoryStream(256*1024);
    readonly byte[] prior=new byte[4*(100+28*12)];
    readonly byte[] signature=new byte[4*(100+28*12)];
    DateTime lastEncoded;
    Rectangle lastRegion;
    int lastCount,requestNext;
    public void RequestNext(){System.Threading.Interlocked.Exchange(ref requestNext,1);}
    public sealed class Frame {
      public string Image;
      public bool Same;
      public double Fraction;
    }
    static Bitmap Fit(ref Bitmap b,int w,int h){
      if(b==null||b.Width!=w||b.Height!=h){
        if(b!=null)b.Dispose();
        b=new Bitmap(w,h,PixelFormat.Format24bppRgb);
      }
      return b;
    }
    public Frame Capture(Rectangle r,string scene,bool auto){
      bool probe=auto&&scene=="game";
      int h=probe?(int)Math.Ceiling(r.Height*.62):r.Height;
      var b=Fit(ref source,r.Width,h);
      using(var g=Graphics.FromImage(b))g.CopyFromScreen(r.Location,Point.Empty,b.Size,CopyPixelOperation.SourceCopy);
      return Encode(b,r,probe);
    }
    internal Frame Encode(Bitmap b,Rectangle r,bool probe){
      int h=b.Height;
      if(probe){
        int y,n,step;
        if(!FindTop(b,r.Height,out n,out y,out step)){lastCount=0;return null;}
        // Re-check icons and title pixels on every pulse, including a single-card reroll.
        if(System.Threading.Interlocked.Exchange(ref requestNext,0)!=0)lastCount=0;
        if(SameCards(b,r,n,y,step))return new Frame{Same=true};
      }else lastCount=0;
      int width=Math.Min(1440,r.Width);
      int height=(int)Math.Round((double)h*width/r.Width);
      if(width!=r.Width){
        var scaled=Fit(ref reduced,width,height);
        using(var g=Graphics.FromImage(scaled))g.DrawImage(b,0,0,width,height);
        b=scaled;
      }
      encoded.SetLength(0);
      b.Save(encoded,ImageFormat.Jpeg);
      return new Frame{Image="data:image/jpeg;base64,"+Convert.ToBase64String(encoded.GetBuffer(),0,(int)encoded.Length),
        Fraction=(double)h/r.Height};
    }
    static int Step(int width,int height,int n){
      int gap=(int)(height*.342);
      return n==4?Math.Min(gap,(int)(width*.241)):gap;
    }
    // Sample the aligned top bars directly on the unscaled pixels, without a JPEG round trip.
    static readonly double[] Scales={1,.84,.70,1.15,1.27};
    internal static bool FindTop(Bitmap b,int height,out int count,out int top){
      int step;return FindTop(b,height,out count,out top,out step);
    }
    static bool FindTop(Bitmap b,int height,out int count,out int top,out int step){
      count=top=step=0;
      var rect=new Rectangle(Point.Empty,b.Size);
      var data=b.LockBits(rect,ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
      try{
        int width=b.Width;
        for(int y=height/12;y<height*.37;y+=Math.Max(2,height/300)){
          // Three offers have a band at centre. Four have a narrow gap there.
          bool centre=Light(data.Scan0,y*data.Stride+3*(width/2))>425;
          for(int pass=0;pass<2;pass++){
            int n=(centre==(pass==0))?3:4;
            foreach(double scale in Scales){
              int d=(int)Math.Round(Step(width,height,n)*scale),hits=0,edges=0;
              if(d*(n-.18)>width)continue;
              int below=(int)(d*.09);
              if(y+below>=b.Height)continue;
              int row=y*data.Stride;
              // Reject empty rows before sampling every card at this size.
              if(Light(data.Scan0,row+3*(width/2-d*(n-1)/2))<=425&&
                 Light(data.Scan0,row+3*(width/2+d*(n-1)/2))<=425)continue;
              for(int i=1-n;i<n;i+=2){
                int center=width/2+i*d/2;
                for(int j=-1;j<=1;j++){
                  int x=center+j*d/6;
                  if(x<0||x>=width)continue;
                  int p=row+3*x;
                  int bright=Light(data.Scan0,p);
                  if(bright<=425)continue;
                  hits++;
                  if(bright-Light(data.Scan0,p+below*data.Stride)>60)edges++;
                }
              }
              if(hits>=(n==3?7:9)&&edges>=2*n-1&&SeparateBars(data.Scan0,row,width,n,d)){
                count=n;top=y;step=d;return true;
              }
            }
          }
        }
        return false;
      }finally{b.UnlockBits(data);}
    }
    static int Light(IntPtr data,int p){
      return Marshal.ReadByte(data,p)+2*Marshal.ReadByte(data,p+1)+Marshal.ReadByte(data,p+2);
    }
    // Do not JPEG-encode a bright map edge or scenery that happens to hit
    // the nine sample points. Use looser bounds than the WebView detector.
    static bool SeparateBars(IntPtr data,int row,int width,int count,int d){
      int stride=Math.Max(1,width/800),gap=Math.Max(3,width/220);
      int start=-1,end=-1,found=0,last=0;
      for(int x=0;x<width+gap+stride;x+=stride){
        if(x<width&&Light(data,row+3*x)>455){
          if(start<0)start=x;
          end=x;
        }else if(start>=0&&x-end>=gap){
          int size=end-start+stride,mid=(start+end)/2;
          if(size>=d*.44&&size<=d*1.12){
            if(found==0||Math.Abs(mid-last-d)>d*.23)found=0;
            last=mid;
            if(++found==count)return true;
          }
          start=-1;
        }
      }
      return false;
    }
    bool SameCards(Bitmap b,Rectangle r,int n,int y,int step){
      var now=DateTime.UtcNow;
      int k=0;
      for(int i=1-n;i<n;i+=2){
        int center=b.Width/2+i*step/2;
        if(center<step*.39||center>=b.Width-step*.39||y+step*.75>=b.Height){lastCount=0;return false;}
        // Denser title sampling catches rerolls that retain the same icon.
        for(int block=0;block<2;block++){
          int rows=block==0?10:12, cols=block==0?10:28;
          for(int row=0;row<rows;row++)for(int col=0;col<cols;col++){
            int xx=center+(int)((col-(cols-1)*.5)*step*(block==0 ? .039:.028));
            int yy=y+(int)(step*(block==0 ? .138+row*.031:.615+row*.011));
            var pixel=b.GetPixel(xx,yy);
            signature[k++]=(byte)((pixel.R+pixel.G*2+pixel.B)/4);
          }
        }
      }
      if(lastCount==n&&lastRegion==r&&(now-lastEncoded).TotalMilliseconds<420){
        int changes=0;
        for(int i=0;i<k&&changes<4;i++)if(Math.Abs(signature[i]-prior[i])>=22)changes++;
        if(changes<4)return true;
      }
      Array.Copy(signature,prior,k);lastCount=n;lastEncoded=now;lastRegion=r;
      return false;
    }
    // Invoked only by the dedicated opt-in shortcut while the game has focus.
    internal static bool SaveExample(Rectangle r,string folder){
      using(var bmp=new Bitmap(r.Width,(int)Math.Ceiling(r.Height*.7),PixelFormat.Format24bppRgb)){
        Rectangle active;
        if(Win.Scene(out active)!="game"||active!=r)return false;
        using(var g=Graphics.FromImage(bmp))g.CopyFromScreen(r.Location,Point.Empty,bmp.Size,CopyPixelOperation.SourceCopy);
        int y,n,d;
        if(Win.Scene(out active)!="game"||active!=r||!FindTop(bmp,r.Height,out n,out y,out d))return false;
        int width=Math.Min(r.Width,n*d),height=Math.Min(bmp.Height-y,(int)(d*.82));
        var rect=new Rectangle((r.Width-width)/2,y,width,height);
        Directory.CreateDirectory(folder);
        string file=DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+"-"+r.Width+"x"+r.Height+".png";
        using(var crop=bmp.Clone(rect,bmp.PixelFormat))crop.Save(Path.Combine(folder,file),ImageFormat.Png);
        return true;
      }
    }
    public void Dispose(){
      if(source!=null)source.Dispose();
      if(reduced!=null)reduced.Dispose();
      encoded.Dispose();
    }
  }
}

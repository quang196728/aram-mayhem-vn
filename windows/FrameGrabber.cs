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
    readonly byte[] prior=new byte[4*2*10*10];
    readonly byte[] signature=new byte[4*2*10*10];
    DateTime lastEncoded;
    Rectangle lastRegion;
    int lastCount;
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
        int y,n;
        if(!FindTop(b,r.Height,out n,out y)){lastCount=0;return null;}
        // Re-check icons and title pixels on every pulse, including a single-card reroll.
        if(SameCards(b,r,n,y))return new Frame{Same=true};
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
    internal static bool FindTop(Bitmap b,int height,out int count,out int top){
      count=top=0;
      var rect=new Rectangle(Point.Empty,b.Size);
      var data=b.LockBits(rect,ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
      try{
        int width=b.Width;
        for(int y=height/10;y<height*.37;y+=Math.Max(2,height/280)){
          for(int n=3;n<=4;n++){
            int d=Step(width,height,n),hits=0,edges=0;
            int below=(int)(d*.09);
            if(y+below>=b.Height)continue;
            for(int i=1-n;i<n;i+=2){
              int center=width/2+i*d/2;
              for(int j=-1;j<=1;j++){
                int x=center+j*d/6;
                if(x<0||x>=width)continue;
                int p=y*data.Stride+3*x;
                int bright=Light(data.Scan0,p);
                if(bright<=425)continue;
                hits++;
                // A bright stretch of the map alone should not trigger JPEG encoding.
                if(bright-Light(data.Scan0,p+below*data.Stride)>60)edges++;
              }
            }
            if(hits>=(n==3?7:9)&&edges>=2*n-1){count=n;top=y;return true;}
          }
        }
        return false;
      }finally{b.UnlockBits(data);}
    }
    static int Light(IntPtr data,int p){
      return Marshal.ReadByte(data,p)+2*Marshal.ReadByte(data,p+1)+Marshal.ReadByte(data,p+2);
    }
    bool SameCards(Bitmap b,Rectangle r,int n,int y){
      var now=DateTime.UtcNow;
      int step=Step(b.Width,r.Height,n),k=0;
      for(int i=1-n;i<n;i+=2){
        int center=b.Width/2+i*step/2;
        if(center<step*.38||center>=b.Width-step*.38||y+step*.72>=b.Height){lastCount=0;return false;}
        for(int block=0;block<2;block++)for(int row=0;row<10;row++)for(int col=0;col<10;col++){
          int xx=center+(int)((col-4.5)*step*(block==0 ? .039 : .078));
          int yy=y+(int)(step*(block==0 ? .138+row*.036 : .63+row*.009));
          var pixel=b.GetPixel(xx,yy);
          signature[k++]=(byte)((pixel.R+pixel.G*2+pixel.B)/4);
        }
      }
      if(lastCount==n&&lastRegion==r&&(now-lastEncoded).TotalMilliseconds<420){
        bool same=true;
        for(int i=0;i<k&&same;i++)same=Math.Abs(signature[i]-prior[i])<22;
        if(same)return true;
      }
      Array.Copy(signature,prior,k);lastCount=n;lastEncoded=now;lastRegion=r;
      return false;
    }
    public void Dispose(){
      if(source!=null)source.Dispose();
      if(reduced!=null)reduced.Dispose();
      encoded.Dispose();
    }
  }
}

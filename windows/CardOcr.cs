using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Windows.Foundation;
using Windows.Graphics.Imaging;
using Windows.Media.Ocr;
using Windows.Storage.Streams;

namespace AramVn {
  // Local, optional Windows OCR. Input consists solely of small monochrome title crops.
  static class CardOcr {
    static readonly Lazy<OcrEngine[]> engines=new Lazy<OcrEngine[]>(Create);
    static OcrEngine[] Create(){
      try {
        var languages=OcrEngine.AvailableRecognizerLanguages;
        return new[]{"vi","en","zh"}.Select(prefix=>languages.FirstOrDefault(l=>
            l.LanguageTag.StartsWith(prefix,StringComparison.OrdinalIgnoreCase)))
          .Where(l=>l!=null).Select(l=>OcrEngine.TryCreateFromLanguage(l)).Where(e=>e!=null).ToArray();
      } catch {return new OcrEngine[0];}
    }
    public static string Languages(){
      try{return string.Join(", ",engines.Value.Select(e=>e.RecognizerLanguage.LanguageTag));}
      catch{return "";}
    }
    public static async Task<string[][]> Read(string[] crops){
      var output=new List<string[]>();
      if(crops==null||crops.Length>4)return output.ToArray();
      foreach(var crop in crops){
        var readings=new List<string>();
        output.Add(new string[0]);
        if(crop==null||crop.Length>44000)continue;
        byte[] pixels=Convert.FromBase64String(crop);
        if(pixels.Length!=512*64)continue;
        using(var writer=new DataWriter()){
          writer.WriteBytes(pixels);
          using(var bitmap=SoftwareBitmap.CreateCopyFromBuffer(writer.DetachBuffer(),BitmapPixelFormat.Gray8,512,64)){
            foreach(var engine in engines.Value){
              var op=engine.RecognizeAsync(bitmap);
              try{
                for(int attempt=0;attempt<60&&op.Status==AsyncStatus.Started;attempt++)
                  await Task.Delay(12).ConfigureAwait(false);
                if(op.Status==AsyncStatus.Completed)readings.Add(op.GetResults().Text);
                else if(op.Status==AsyncStatus.Started)op.Cancel();
              }finally{if(op.Status!=AsyncStatus.Started)op.Close();}
            }
          }
        }
        output[output.Count-1]=readings.ToArray();
      }
      return output.ToArray();
    }
  }
}

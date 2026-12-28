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
    static Task<string> Decode(OcrEngine engine,SoftwareBitmap bitmap){
      var result=new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
      try{
        var op=engine.RecognizeAsync(bitmap);
        op.Completed=(sender,status)=>{
          try{result.TrySetResult(status==AsyncStatus.Completed?sender.GetResults().Text:"");}
          catch{result.TrySetResult("");}
          finally{sender.Close();}
        };
      }catch{result.TrySetResult("");}
      return result.Task;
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
            // Independent recognizers read the same immutable crop concurrently.
            var tasks=engines.Value.Select(engine=>Decode(engine,bitmap));
            readings.AddRange(await Task.WhenAll(tasks).ConfigureAwait(false));
          }
        }
        output[output.Count-1]=readings.ToArray();
      }
      return output.ToArray();
    }
  }
}

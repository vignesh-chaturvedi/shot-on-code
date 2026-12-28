// decode in.mov from to out.mov : reads a phone clip through Apple's own HDR to SDR conversion, 60 fps, 10 bit
#import <AVFoundation/AVFoundation.h>
int main(int c,char**v){@autoreleasepool{
  AVURLAsset*as=[AVURLAsset URLAssetWithURL:[NSURL fileURLWithPath:@(v[1])] options:nil]; double t0=atof(v[2]),t1=atof(v[3]);
  AVMutableVideoComposition*vc=[AVMutableVideoComposition videoCompositionWithPropertiesOfAsset:as];
  vc.colorPrimaries=AVVideoColorPrimaries_ITU_R_709_2; vc.colorTransferFunction=AVVideoTransferFunction_ITU_R_709_2; vc.colorYCbCrMatrix=AVVideoYCbCrMatrix_ITU_R_709_2; vc.frameDuration=CMTimeMake(1,60);
  int W=vc.renderSize.width,H=vc.renderSize.height; NSError*e=nil; AVAssetReader*rd=[AVAssetReader assetReaderWithAsset:as error:&e];
  AVAssetReaderVideoCompositionOutput*o=[AVAssetReaderVideoCompositionOutput assetReaderVideoCompositionOutputWithVideoTracks:[as tracksWithMediaType:AVMediaTypeVideo] videoSettings:@{(id)kCVPixelBufferPixelFormatTypeKey:@(kCVPixelFormatType_420YpCbCr10BiPlanarVideoRange)}];
  o.videoComposition=vc; o.alwaysCopiesSampleData=NO; [rd addOutput:o]; rd.timeRange=CMTimeRangeFromTimeToTime(CMTimeMakeWithSeconds(t0,600),CMTimeMakeWithSeconds(t1,600));
  NSString*cmd=[NSString stringWithFormat:@"ffmpeg -y -v error -f rawvideo -pix_fmt p010le -s %dx%d -r 60 -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 -i - -c:v prores_videotoolbox -profile:v hq -colorspace bt709 -color_primaries bt709 -color_trc bt709 '%s'",W,H,v[4]];
  FILE*f=popen(cmd.UTF8String,"w"); if(![rd startReading]){printf("fail %s\n",rd.error.description.UTF8String);return 1;} int n=0; double a=0,z=0; CMSampleBufferRef s;
  while((s=[o copyNextSampleBuffer])){@autoreleasepool{CVImageBufferRef b=CMSampleBufferGetImageBuffer(s); CVPixelBufferLockBaseAddress(b,1);
    for(int p=0;p<2;p++){int h=p?H/2:H; size_t st=CVPixelBufferGetBytesPerRowOfPlane(b,p); char*q=CVPixelBufferGetBaseAddressOfPlane(b,p); for(int y=0;y<h;y++)fwrite(q+y*st,1,W*2,f);}
    CVPixelBufferUnlockBaseAddress(b,1); z=CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(s)); if(!n)a=z; n++; CFRelease(s);}}
  int r=pclose(f); printf("%d frames %dx%d  %.4f to %.4f  status %ld  ffmpeg %d %s\n",n,W,H,a,z,(long)rd.status,r,rd.error?rd.error.description.UTF8String:""); return 0;}}

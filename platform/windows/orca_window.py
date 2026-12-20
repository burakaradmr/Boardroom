"""Window-scoped capture and input for the local Orca desktop. No global input."""
import base64, ctypes, io, json, os, sys, time
import win32api, win32con as C, win32gui as gui, win32process, win32ui
from PIL import Image

user = ctypes.windll.user32
user.SetProcessDPIAware()
exe = os.path.realpath(os.path.join(os.environ['LOCALAPPDATA'],'Programs','orca','Orca.exe'))
def matches(h):
    if not gui.IsWindow(h) or gui.GetClassName(h)!='Chrome_WidgetWin_1':
        return False
    _,pid=win32process.GetWindowThreadProcessId(h)
    try:
        proc=win32api.OpenProcess(0x1000,False,pid)
        path=ctypes.create_unicode_buffer(32768)
        size=ctypes.c_uint(len(path))
        return bool(ctypes.windll.kernel32.QueryFullProcessImageNameW(int(proc),0,path,ctypes.byref(size))) and os.path.normcase(path.value)==os.path.normcase(exe)
    except Exception:
        return False

def window():
    found=[]
    gui.EnumWindows(lambda h,_:found.append(h) if gui.IsWindowVisible(h) and matches(h) else None,None)
    if not found: raise ValueError('Orca penceresi bulunamadı.')
    hwnd=max(found,key=lambda h:gui.GetClientRect(h)[2]*gui.GetClientRect(h)[3])
    if gui.IsIconic(hwnd):gui.ShowWindow(hwnd,C.SW_SHOWNOACTIVATE)
    return hwnd

# Chromium parks the input HWND when a window is completely occluded.
# Keep one corner on the virtual display only for the lifetime of this client.
class LiveWindow:
    def __init__(self,h):
        self.h=h
        self.saved=None
        self.target=None
        self.placement=None
        self.flags=C.SWP_NOACTIVATE|C.SWP_NOSIZE
    def restore(self):
        if self.saved is None:return
        rect,topmost=self.saved
        self.saved=None
        if matches(self.h) and gui.GetWindowRect(self.h)[:2]==self.target:
            gui.SetWindowPos(self.h,C.HWND_TOPMOST if topmost else C.HWND_NOTOPMOST,rect[0],rect[1],0,0,self.flags)
            if self.placement:
                previous=gui.GetForegroundWindow()
                gui.SetWindowPlacement(self.h,self.placement)
                self.placement=None
                if previous and previous!=self.h and gui.GetForegroundWindow()==self.h:
                    try:gui.SetForegroundWindow(previous)
                    except Exception:pass
            if not topmost and gui.GetForegroundWindow()!=self.h:
                gui.SetWindowPos(self.h,C.HWND_BOTTOM,0,0,0,0,self.flags|C.SWP_NOMOVE)
    def ready(self):
        h=self.h
        if gui.GetForegroundWindow()==h:
            self.restore()
        if gui.FindWindowEx(h,0,'Chrome_RenderWidgetHostHWND',None):return
        if not self.saved and not gui.IsIconic(h) and gui.GetForegroundWindow()!=h:
            rect=gui.GetWindowRect(h)
            if user.IsZoomed(h):
                self.placement=gui.GetWindowPlacement(h)
                gui.ShowWindow(h,C.SW_SHOWNOACTIVATE)
                rect=gui.GetWindowRect(h)
            self.saved=(rect,bool(gui.GetWindowLong(h,C.GWL_EXSTYLE)&C.WS_EX_TOPMOST))
            monitors=[m[2] for m in win32api.EnumDisplayMonitors()]
            _,_,right,bottom=max(monitors,key=lambda m:(m[2],m[3]))
            margin=gui.ClientToScreen(h,(0,0))[0]-rect[0]
            self.target=(right-margin-1,bottom-1)
            gui.SetWindowPos(h,C.HWND_TOPMOST,*self.target,0,0,self.flags)
            self.target=gui.GetWindowRect(h)[:2]
        for _ in range(30):
            if gui.FindWindowEx(h,0,'Chrome_RenderWidgetHostHWND',None):return
            time.sleep(.04)
        raise ValueError('Orca etkin değil. Pencereyi açıp yeniden bağlan.')

def renderer(h):
    child=gui.FindWindowEx(h,0,'Chrome_RenderWidgetHostHWND',None)
    if not child:raise ValueError('Orca giriş penceresi hazır değil.')
    return child

def frame(h):
    if gui.IsIconic(h):raise ValueError('Orca simge durumunda. Pencereyi geri yükle.')
    _,_,w,y=gui.GetClientRect(h)
    if not 100<w<9000 or not 100<y<9000: raise ValueError('Geçersiz boyut.')
    dc=gui.GetDC(h)
    src=win32ui.CreateDCFromHandle(dc)
    dst=src.CreateCompatibleDC()
    bmp=win32ui.CreateBitmap()
    bmp.CreateCompatibleBitmap(src,w,y)
    old=dst.SelectObject(bmp)
    try:
        if not user.PrintWindow(h,dst.GetSafeHdc(),3):raise ValueError('Orca görüntüsü alınamadı.')
        pic=Image.frombytes('RGB',(w,y),bmp.GetBitmapBits(True),'raw','BGRX')
    finally:
        dst.SelectObject(old)
        gui.DeleteObject(bmp.GetHandle())
        dst.DeleteDC()
        src.DeleteDC()
        gui.ReleaseDC(h,dc)
    pic.thumbnail((1880,1250),Image.Resampling.BILINEAR)
    output=io.BytesIO()
    pic.save(output,'JPEG',quality=87,subsampling=0)
    return dict(w=w,h=y,image=base64.b64encode(output.getvalue()).decode())

def pointer(h,d):
    _,_,w,y=gui.GetClientRect(h)
    x=int(max(0,min(w-1,d['x']*w)))
    y=int(max(0,min(y-1,d['y']*y)))
    target=renderer(h)
    pos=gui.ClientToScreen(h,(x,y))
    kind=d['type']
    flags=1 if d.get('held') else 0
    if kind=='wheel':
        flags|=(int(max(-1200,min(1200,d['delta'])))&65535)<<16
    else:
        pos=gui.ScreenToClient(target,pos)
    msg={'move':C.WM_MOUSEMOVE,'down':C.WM_LBUTTONDOWN,'up':C.WM_LBUTTONUP,'double':C.WM_LBUTTONDBLCLK,'wheel':C.WM_MOUSEWHEEL}[kind]
    point=win32api.MAKELONG(*pos)
    if kind in ('down','double'):gui.PostMessage(target,C.WM_MOUSEMOVE,0,point)
    gui.SendMessageTimeout(target,msg,flags,point,2,400)

def key(h,d):
    target=renderer(h)
    k=d['key']
    vk={'Backspace':8,'Tab':9,'Enter':13,'Escape':27,'PageUp':33,'PageDown':34,'End':35,'Home':36,'ArrowLeft':37,'ArrowUp':38,'ArrowRight':39,'ArrowDown':40,'Delete':46}.get(k)
    if vk:
        scan=win32api.MapVirtualKey(vk,0)<<16
        gui.PostMessage(target,C.WM_KEYDOWN,vk,1|scan)
        gui.PostMessage(target,C.WM_KEYUP,vk,1|scan|0xc0000000)
    elif len(k)==1 and k.isprintable():
        b=k.encode('utf-16-le')
        for i in range(0,len(b),2):gui.PostMessage(target,C.WM_CHAR,int.from_bytes(b[i:i+2],'little'),1)

def serve():
    global live
    # Node always writes UTF-8 JSON, independent of the Windows ANSI code page.
    sys.stdin.reconfigure(encoding="utf-8")
    hwnd=None
    for line in sys.stdin:
        try:
            d=json.loads(line)
            if d['op']=='frame' and not hwnd:
                hwnd=window()
                live=LiveWindow(hwnd)
            if not hwnd or not matches(hwnd):raise ValueError('Orca penceresi kapandı.')
            live.ready()
            if d['op']=='frame':result=frame(hwnd)
            else:
                for e in d['events'][:64]:
                    if e['type']=='key':key(hwnd,e)
                    else:pointer(hwnd,e)
                result={'ok':True}
        except ValueError as err: result={'error':str(err)}
        except Exception:result={'error':'Orca penceresine erişilemedi.'}
        print(json.dumps(result),flush=True)

if __name__=='__main__':
    live=None
    try:serve()
    finally:
        if live:live.restore()

#![windows_subsystem="windows"]
use std::{env,io::{Read,Write},net::TcpStream,os::windows::process::CommandExt,path::PathBuf,process::Command,thread::sleep,time::Duration};
#[link(name="user32")]
unsafe extern "system" {fn MessageBoxW(hwnd:usize,text:*const u16,title:*const u16,flags:u32)->i32;}
fn wide(s:&str)->Vec<u16>{s.encode_utf16().chain([0]).collect()}
fn ready()->bool{
 let Ok(mut s)=TcpStream::connect_timeout(&"127.0.0.1:47328".parse().unwrap(),Duration::from_millis(280))else{return false};
 let _=s.set_read_timeout(Some(Duration::from_millis(500)));
 if s.write_all(b"GET / HTTP/1.1\r\nHost: 127.0.0.1:47328\r\nConnection: close\r\n\r\n").is_err(){return false}
 let mut response=String::new();
 s.take(16384).read_to_string(&mut response).is_ok() && response.contains("name=\"room\"") && response.contains("Boardroom")
}
fn launch()->Result<(),String>{
 let base=env::current_exe().map_err(|e|e.to_string())?.parent().unwrap().to_path_buf();
 if !ready(){
 let node=PathBuf::from(env::var_os("ProgramFiles").unwrap()).join("nodejs/node.exe");
 let mut server=Command::new(node).current_dir(&base).arg(base.join("server").join("server.cjs")).creation_flags(0x08000000).spawn().map_err(|e|format!("Node.js başlatılamadı. {e}"))?;
 for _ in 0..25{sleep(Duration::from_millis(160));if ready(){break}if server.try_wait().ok().flatten().is_some(){break}}
 if !ready(){return Err("Salon açılamadı. 47328 bağlantı noktasını ve server/server.cjs dosyasını kontrol et.".into())}
 }
 let edge=PathBuf::from(env::var_os("ProgramFiles(x86)").unwrap()).join("Microsoft/Edge/Application/msedge.exe");
 Command::new(edge).args(["--app=http://127.0.0.1:47328/","--start-maximized"]).spawn().map_err(|e|format!("Edge başlatılamadı. {e}"))?;
 Ok(())
}
fn main(){
 if let Err(err)=launch(){unsafe{MessageBoxW(0,wide(&err).as_ptr(),wide("Boardroom").as_ptr(),16);}}
}

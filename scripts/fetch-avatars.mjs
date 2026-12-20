// The Avaturn and AvatarSDK sample avatars are for non-commercial use only,
// so they are downloaded from their source instead of being stored in this repository.
import {createHash} from 'node:crypto'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'

const source='https://raw.githubusercontent.com/met4citizen/TalkingHead/cf170209c49f8f67f96e3ed55bd7e9db06c5b2b3/avatars/'
const files={
 'avaturn.glb':'f56e7a34e249597cff08ba7ef7ce597b61b66b455a21023f186e769caca0cdda',
 'avatarsdk.glb':'193c07c351f1f94b12b499ece3f8813432dbe902afe0b5dd6957e788a9a36605'
}
const hash=data=>createHash('sha256').update(data).digest('hex')
for(const [name,expected] of Object.entries(files)){
 const target=new URL('../public/'+name,import.meta.url)
 if(existsSync(target)&&hash(readFileSync(target))===expected){console.log(name+' hazır');continue}
 const res=await fetch(source+name)
 if(!res.ok)throw Error(name+' indirilemedi. HTTP '+res.status)
 const data=Buffer.from(await res.arrayBuffer())
 if(hash(data)!==expected)throw Error(name+' beklenen dosya değil, kaydedilmedi.')
 writeFileSync(target,data)
 console.log(name+' indirildi')
}

import {readdir,readFile,writeFile,mkdir} from "node:fs/promises";
import {dirname} from "node:path";
for(const name of (await readdir("assets")).filter(n=>/^visual-\d+\.json$/.test(n))){
 const entries=JSON.parse(await readFile("assets/"+name,"utf8"));
 for(const [file,base64] of Object.entries(entries)){
  if(!/^public\/[a-zA-Z0-9_./-]+\.(png|webp|woff2|jpg|jpeg|ico)$/i.test(file)||file.includes(".."))throw Error("Caminho inválido");
  await mkdir(dirname(file),{recursive:true});await writeFile(file,Buffer.from(base64,"base64"));
 }
}

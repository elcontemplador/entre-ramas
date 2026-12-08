
  const fs=require('node:fs');const path=require('node:path');
  const root=path.resolve(__dirname,'..'),read=name=>JSON.parse(fs.readFileSync(path.join(root,'data',name+'.json'),'utf8'));
  const [birds,media,cover]=['birds','media','cover'].map(read);
  const esc=s=>String(s??'').replace(/[|]/g,'&#124;').replace(/([\\[\]])/g,'\\$1').replace(/[\r\n]+/g,' ');
  const link=(name,url)=>`[${esc(name)}](${url})`;
  const line=(m,type)=>`| ${type} | ${link(m.author,m.source)} | ${link(m.license,m.licenseUrl)} | ${esc([m.place,m.date].filter(Boolean).join(' · '))} | ${esc(m.changes)} | \`${m.src}\`${m.soundId?' · '+link('Sonido '+m.soundId,m.licenseRecord):''} |`;
  const table=['| Recurso | Autor y original | Licencia individual | Procedencia | Edición para el juego | Archivo publicado |','| --- | --- | --- | --- | --- | --- |'];
  const doc=['# Créditos de Entre ramas','','Cada pieza conserva la licencia enlazada en su fila. Los recortes de las miniaturas y de la portada se ajustan a la pantalla. Las fotos del encuentro pueden ampliarse para observar su encuadre completo. Los sonidos son extractos preparados para la escucha en móvil.','','## Portada','',...table,line(cover,'Foto'),'','## Fotos y grabaciones de las especies',''];
  for(const bird of [...birds].sort((a,b)=>a.name.localeCompare(b.name,'es'))){
    doc.push(`### ${bird.name}`,'',`*${bird.scientific}*. ${link('Guía de la especie',bird.guide)}.`,'',...table);
    for(const photo of media[bird.id].photos)doc.push(line(photo,'Foto'));
    for(const sound of media[bird.id].sounds)doc.push(line(sound,'Voz'));
    doc.push('');
  }
  doc.push('## Textos, datos e interfaz','','Las descripciones y las pistas se redactaron para este proyecto. Los nombres, rasgos y hábitats se contrastaron con las fichas de SEO/BirdLife enlazadas en cada especie. La presencia regional en diciembre se comprobó con datos de Cornell Lab of Ornithology, Imani J, Audette C, Auer T y colaboradores (2026), *EOD – eBird Observation Dataset*, consultado en GBIF el 8 de diciembre de 2026. [Colección y DOI](https://doi.org/10.15468/aomfnb) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).','','El icono, la interfaz y el código se crearon para Entre ramas. El sitio usa las tipografías de cada dispositivo. La licencia de una fotografía o grabación corresponde únicamente a esa pieza.','');
  const target=path.join(root,'CREDITOS.md');const expected=doc.join('\n');
  if(process.argv.includes('--check')){
    if(fs.readFileSync(target,'utf8').replace(/\r\n/g,'\n')!==expected){console.error('CREDITOS.md no coincide con los recursos publicados.');process.exitCode=1;}
  }else fs.writeFileSync(target,expected);

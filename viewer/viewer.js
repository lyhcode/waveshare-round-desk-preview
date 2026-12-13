function createCamperScreen() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1080;
  const ctx = canvas.getContext('2d');
  ctx.scale(3, 3);
  const ink = '#f4f0df', silver = '#c2c6bd', amber = '#ffc578';
  const sans = '"Barlow", "Avenir Next", "Trebuchet MS", sans-serif';
  const dialFont = '"Barlow Condensed", "Avenir Next Condensed", "Helvetica Neue", sans-serif';
  const state = { battery: 82, water: 64, cabin: 24, lights: true };
  function path(points, color, width = 1) {
    ctx.beginPath();
    points.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }
  function arc(x,y,r,a,b,color,width) {
    ctx.beginPath(); ctx.arc(x,y,r,a,b); ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
  }
  function label(str, x, y, size, color, weight = 600, spacing = 0, family = sans) {
    ctx.font = weight + ' ' + size + 'px ' + family;
    ctx.fillStyle=color; ctx.textAlign='left'; ctx.textBaseline='middle';
    const letters=Array.from(str);
    const widths=letters.map(c=>ctx.measureText(c).width);
    let left=x-(widths.reduce((a,b)=>a+b,0)+spacing*(letters.length-1))/2;
    letters.forEach((c,i)=>{ctx.fillText(c,left,y);left+=widths[i]+spacing;});
  }
  ctx.beginPath();ctx.arc(180,180,179.7,0,2*Math.PI);ctx.clip();
  const face=ctx.createLinearGradient(74,20,273,340);
  face.addColorStop(0,'#292e2e');face.addColorStop(.6,'#191e20');face.addColorStop(1,'#101516');
  ctx.fillStyle=face;ctx.fillRect(0,0,360,360);
  arc(180,180,174,0,2*Math.PI,'#404749',.75);

  // Each mark represents two percentage points on the battery scale.
  const rad = deg => deg * Math.PI / 180;
  const start=158, sweep=224, theta=rad(start+sweep*state.battery/100);
  const polar=(r,a)=>[180+r*Math.cos(a),180+r*Math.sin(a)];
  const metal=ctx.createLinearGradient(22,134,330,112);
  metal.addColorStop(0,'#967b57');metal.addColorStop(.44,'#dcad71');metal.addColorStop(1,'#ffd191');
  arc(180,180,161,rad(start),rad(start+sweep),'#424a4a',3.1);
  arc(180,180,161,rad(start),theta,metal,3.1);
  for(let i=0;i<=50;i++) {
    const a=rad(start+sweep*i/50);
    const major=i%5===0;
    path([polar(154,a),polar(major?143:149,a)],i*2<=state.battery?'#c7ae88':'#687071',major?1.6:1);
  }
  const v=polar(159,theta), back=polar(143,theta), tx=-Math.sin(theta),ty=Math.cos(theta);
  ctx.beginPath();ctx.moveTo(v[0]+tx*3.5,v[1]+ty*3.5);ctx.lineTo(...back);ctx.lineTo(v[0]-tx*3.5,v[1]-ty*3.5);ctx.closePath();ctx.fillStyle=amber;ctx.fill();

  // A camper side elevation identifies the vehicle dashboard.
  ctx.save();ctx.translate(151,51);ctx.lineCap='round';ctx.lineJoin='round';
  path([[1,18],[1,7],[4,4],[32,4],[36,6],[46,6],[55,15],[57,16],[57,21],[51,21]],silver,1.7);
  path([[1,18],[1,21],[6,21]],silver,1.7);path([[16,21],[40,21]],silver,1.7);
  path([[6,8],[17,8],[17,13],[6,13],[6,8]],silver,1.1);
  path([[21,8],[29,8],[29,13],[21,13],[21,8]],silver,1.1);
  path([[36,8],[44,8],[50,14],[38,14],[36,8]],silver,1.1);
  path([[32,8],[32,18]],silver,.9);path([[4,1],[26,1]],amber,1.5);
  arc(11,21,3.2,0,2*Math.PI,silver,1.5);arc(46,21,3.2,0,2*Math.PI,silver,1.5);
  ctx.restore();

  label('HOUSE BATTERY',180,99,15,silver,650,1.85);
  label(String(state.battery),166,163,100,ink,500,-2.5,dialFont);
  label('%',234,181,26,amber,500,0,dialFont);
  path([[66,209],[294,209]],'#59605e',.9);
  const xs=[89,180,271];
  path([[136,229],[136,273]],'#4a504f',.9);
  path([[224,229],[224,273]],'#4a504f',.9);
  [['WATER',xs[0]],['CABIN',xs[1]],['LIGHTS',xs[2]]].forEach(([s,x])=>label(s,x,232,13.5,silver,600,1.1));
  label(state.water+'%',xs[0],260,30,ink,500,-.55,dialFont);
  label(state.cabin+'°C',xs[1],260,30,ink,500,-.55,dialFont);
  ctx.beginPath();ctx.arc(252,261,3.1,0,2*Math.PI);ctx.fillStyle=amber;ctx.fill();
  label(state.lights?'ON':'OFF',279,260,27,amber,550,.15,dialFont);
  label('DEMO MODE',180,310,12,'#a8afa7',550,1.4);
  return canvas;
}

window.startViewer = () => {
  'use strict';
  const {THREE: T, OrbitControls, gunzipSync} = window.ViewLib;
  const $ = id => document.getElementById(id);
  const status = $('status');
  const problems = $('load-error');
  const optionalCaps = ['smooth-cap', 'fluted-cap'];
  const geometry = JSON.parse($('model-parts').textContent);
  const screws = geometry.filter(item => ['screw-1','screw-2','screw-3'].includes(item.id));
  const parts = geometry.filter(item => !screws.includes(item) && !['board','electronics','power'].includes(item.group))
    .map(item => ({...item, shapes:[item]}));
  parts.push({
    id:'mounting-screws', label:'M2 × 5 mounting screws (3)', group:'hardware', color:screws[0].color,
    visible:screws.every(item => item.visible), keywords:'screws fasteners m2', shapes:screws
  }, {
    id:'board-body', label:'Display board assembly', group:'assembly', color:'#366b54', visible:true,
    keywords:'display touchscreen glass pcb circuit board', shapes:geometry.filter(item => ['board','electronics'].includes(item.group))
  }, {
    id:'board-ribbon', label:'USB-C head and flex route', group:'assembly', color:'#be8150', visible:true,
    keywords:'ribbon flat flex cable usb-c SHK-50305 right-angle plug power', shapes:geometry.filter(item => item.group==='power')
  });
  const rows = new Map();
  const groups = [];
  let favoriteCap = 'fluted-cap';
  let updateFrame = () => {};
  let applySection = () => {};
  let restoreView = () => {};
  const make = (tag, cls, caption) => {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (caption) element.textContent = caption;
    return element;
  };
  const elGroup = (parent, title, items, open = false) => {
    const section = make('details');
    section.open = open;
    const summary = make('summary');
    const check = make('input', 'group-check');
    check.type = 'checkbox';
    check.setAttribute('aria-label', 'Toggle group: ' + title);
    const count = make('span','group-count');
    summary.append(check, make('span','group-title',title), count);
    section.append(summary); parent.append(section);
    groups.push({section, check, count, title, items});
    check.addEventListener('click', e => e.stopPropagation());
    check.addEventListener('change', () => { setBatch(items, check.checked); refresh(); });
    return section;
  };
  function setBatch(items, enabled) {
    const bothCaps = optionalCaps.every(id => items.some(p => p.id === id));
    for (const p of items) {
      if (bothCaps && optionalCaps.includes(p.id)) p.on = enabled && p.id === favoriteCap;
      else p.on = enabled;
    }
  }
  function addRow(parent, p) {
    const row = make('label', 'part-row');
    row.dataset.part = p.id;
    const cb = make('input');
    cb.type = 'checkbox';
    const swatch = make('span','swatch');
    swatch.style.backgroundColor = p.color;
    row.append(cb, swatch, make('span','part-name',p.label));
    parent.append(row); rows.set(p.id, {row, cb});
    cb.addEventListener('change', () => {
      p.on = cb.checked;
      if (p.on && optionalCaps.includes(p.id)) {
        favoriteCap = p.id;
        for (const other of parts) {
          if (other.id !== p.id && optionalCaps.includes(other.id)) other.on = false;
        }
      }
      refresh();
    });
  }
  function mountTree() {
    const tree = $('parts');
    for (const [key,title,open] of [
      ['desk','Desk panel',true], ['mount','Printed parts',true], ['hardware','Fasteners',true],
      ['assembly','Board and power',true], ['tools','Driver clearance',false]
    ]) {
      const items = parts.filter(p => p.group === key);
      if (!items.length) continue;
      const section = elGroup(tree,title,items,open);
      for (const item of items) addRow(section,item);
    }
  }
  let selectionReady = false;
  function refresh() {
    let visible = 0;
    for (const p of parts) {
      if (p.mesh) p.mesh.visible = p.on;
      rows.get(p.id).cb.checked = p.on;
      if (p.on) visible++;
    }
    for (const g of groups) {
      const count = g.items.filter(p => p.on).length;
      const maxActive = g.items.length - Number(optionalCaps.every(id => g.items.some(p => p.id === id)));
      g.check.checked = count === maxActive;
      g.check.indeterminate = count > 0 && !g.check.checked;
      g.count.textContent = count + ' / ' + g.items.length;
    }
    $('visible-count').textContent = visible + ' / ' + parts.length;
    if (selectionReady) status.textContent = visible ? '' : 'Select parts to display the model.';
    applySection();
    updateFrame();
  }
  function setFilter() {
    const q = $('filter').value.trim().toLocaleLowerCase();
    for (const p of parts) {
      const row = rows.get(p.id).row;
      row.hidden = !!q && !p.search.includes(q);
    }
    for (const group of groups) {
      if (q && group.beforeSearch === undefined) group.beforeSearch = group.section.open;
      group.section.hidden = !!q && !group.items.some(p => !rows.get(p.id).row.hidden);
      if (q && !group.section.hidden) group.section.open = true;
      if (!q && group.beforeSearch !== undefined) {
        group.section.open = group.beforeSearch;
        delete group.beforeSearch;
      }
    }
    $('no-hits').hidden = parts.some(p => !rows.get(p.id).row.hidden);
  }
  for (const p of parts) {
    p.on = p.visible;

  }
  mountTree();
  for (const p of parts) {
    p.search = [p.label,p.id,p.keywords || '',...groups.filter(g => g.items.includes(p)).map(g => g.title)].join(' ').toLocaleLowerCase();
  }
  const empty = make('p',null,'No matching parts.');
  empty.id = 'no-hits'; empty.hidden = true;empty.style.padding='12px 16px';$('parts').append(empty);
  $('filter').addEventListener('input',setFilter);
  $('show-all').addEventListener('click', () => {setBatch(parts,true);refresh();});
  $('hide-all').addEventListener('click', () => {setBatch(parts,false);refresh();});
  function isolateHousing(view='inside') {
    for (const part of parts) part.on = part.id === 'housing';
    $('filter').value = '';
    setFilter();
    refresh();
    restoreView(typeof view==='string'?view:'inside');
  }
  $('housing-only').addEventListener('click',isolateHousing);
  $('assembled').addEventListener('click', () => {
    favoriteCap='fluted-cap';
    for (const p of parts) p.on=p.visible;
    $('filter').value='';setFilter();refresh();restoreView();
  });
  refresh();
  const stage = $('stage');
  const canvas = $('viewport');
  status.textContent='Loading geometry…';
  function initialize() {
    const packed = window.viewerAssets['model-mesh'];
    const bytes = gunzipSync(packed);
    const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
    renderer.setClearColor(0x000000,0);
    renderer.outputColorSpace=T.SRGBColorSpace;
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1,1,1,-1,.1,2400);
    camera.up.set(0,0,1);
    const controls = new OrbitControls(camera,canvas);
    controls.enableDamping=false;
    controls.minZoom=.12;controls.maxZoom=100;
    controls.rotateSpeed=.85;controls.zoomSpeed=1.05;
    const hemi = new T.HemisphereLight(0xfffcf5,0xc1d0de,1.55);
    hemi.up.set(0,0,1);hemi.position.set(0,0,1);scene.add(hemi);
    for (const [color,intensity,x,y,z] of [[0xfff2de,2.15,-60,-90,140],[0xd7e5ff,1.05,90,75,40],[0xffe8d6,.85,10,45,-100]]) {
      const light=new T.DirectionalLight(color,intensity);
      light.position.set(x,y,z);scene.add(light);
    }
    const locknutLight = new T.DirectionalLight(0xfff2e4,1.5);
    locknutLight.position.set(-85,-100,-52);
    scene.add(locknutLight);
    const threadLight=new T.DirectionalLight(0xfff5dd,1.65);
    scene.add(threadLight);scene.add(threadLight.target);
    let selectedThread='lower';
    const matCache = new Map();
    function material(color,p) {
      const tool=p.group==='tools';
      const key=color+'|'+String(!!p.doubleSided)+'|'+(tool?'tool':p.group==='desk'?'wood':p.id==='nut'?'nut':optionalCaps.includes(p.id)?'bezel':p.id==='housing'?'housing':'std');
      if (!matCache.has(key)) {
        const mat=new T.MeshStandardMaterial({color,roughness:optionalCaps.includes(p.id)?.58:.77,metalness:.06,side:p.doubleSided ? T.DoubleSide : T.FrontSide,flatShading:!['housing','nut',...optionalCaps].includes(p.id)});
        if (tool) { mat.transparent=true;mat.opacity=.36;mat.depthWrite=false; }
        if (p.group==='desk') {
          mat.onBeforeCompile = shader => {
            shader.vertexShader='varying vec3 timberPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntimberPos=position;');
            shader.fragmentShader='varying vec3 timberPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
            float wave = timberPos.y*.82+timberPos.z*.65+.33*sin(timberPos.x*.13)+.22*sin(timberPos.x*.23+timberPos.y*.09);
            float grain = .5+.5*sin(wave*2.2+.44*sin(wave*.85));
            diffuseColor.rgb *= .94+.07*grain+.018*sin(wave*8.0);`);
          };
        }
        matCache.set(key,mat);
      }
      return matCache.get(key);
    }
    const attr = (Type,offset,count) => new Type(bytes.buffer,bytes.byteOffset+offset,count);
    function setSurfaceNormals(geo, data) {
      if (data.normalOffset === undefined) {
        geo.computeVertexNormals();
      } else {
        const xyz = attr(Int16Array, data.normalOffset, geo.getAttribute('position').count * 3);
        geo.setAttribute('normal', new T.BufferAttribute(xyz, 3, true));
      }
    }
    function createMesh(p) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(attr(Float32Array,p.positionOffset,p.vertexCount*3),3));
      geo.setIndex(new T.BufferAttribute(attr(Uint32Array,p.indexOffset,p.indexCount),1));
      setSurfaceNormals(geo,p);geo.computeBoundingBox();geo.computeBoundingSphere();
      let mats=material(p.color,p);
      if (p.materials?.length) {
        mats=p.materials.map((m,i) => {geo.addGroup(m.start,m.count,i);return material(m.color,p);});
      }
      const mesh=new T.Mesh(geo,mats);
      mesh.name=p.label;
      return mesh;
    }
    function makeScreenMock() {
      const texture = new T.CanvasTexture(createCamperScreen());
      texture.colorSpace = T.SRGBColorSpace;
      texture.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
      const surface = new T.CircleGeometry(22.84,192);
      surface.translate(0,.4,11.52);
      surface.computeBoundingBox();
      const ink = new T.MeshBasicMaterial({
        map:texture, side:T.FrontSide, toneMapped:false, transparent:true
      });
      const overlay = new T.Mesh(surface,ink);
      overlay.name='Camper control display mockup';
      overlay.userData.mockScreen=true;
      return overlay;
    }
    for (const p of parts) {
      p.mesh=new T.Group();
      p.mesh.name=p.label; p.mesh.visible=p.on;
      for (const shape of p.shapes) p.mesh.add(createMesh(shape));
      // The native R32 assembly retains the housing datum; the browser datum is the desktop.
      if(!['desk','nut'].includes(p.id))p.mesh.position.z=.30;
      if (p.id==='board-body') p.mesh.add(makeScreenMock());
      scene.add(p.mesh);
    }
    const nativeSections = JSON.parse($('native-sections').textContent);
    const deskData=JSON.parse($('desk-cut-geometry').textContent);
    const deskGeo=new T.BufferGeometry();
    deskGeo.setAttribute('position',new T.Float32BufferAttribute(deskData.v.flat(),3));
    deskGeo.setIndex(deskData.i); deskGeo.computeVertexNormals(); deskGeo.computeBoundingBox();
    const deskPart=parts.find(p=>p.id==='desk'), nutPart=parts.find(p=>p.id==='nut');
    const nutSectionData=JSON.parse($('nut-section-mesh').textContent);
    const unbin=(s,Tp)=>{const b=gunzipSync(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));return new Tp(b.buffer,b.byteOffset,b.byteLength/Tp.BYTES_PER_ELEMENT)};
    const nutSectionGeo=new T.BufferGeometry();
    nutSectionGeo.setAttribute('position',new T.BufferAttribute(unbin(nutSectionData.p,Float32Array),3));
    nutSectionGeo.setIndex(new T.BufferAttribute(unbin(nutSectionData.i,Uint32Array),1));
    nutSectionGeo.computeVertexNormals();
    nutSectionGeo.addGroup(0,nutSectionData.count,0);
    nutSectionGeo.addGroup(nutSectionData.count,nutSectionGeo.index.count-nutSectionData.count,1);
    const nutSection=new T.Mesh(nutSectionGeo,[nutPart.mesh.children[0].material,new T.MeshStandardMaterial({color:0xd9af73,roughness:.88,flatShading:true})]);
    nutSection.name='Locknut · radial section';nutSection.visible=false;scene.add(nutSection);
    const deskCut=new T.Mesh(deskGeo,deskPart.mesh.children[0].material);
    deskCut.name='Desk panel · cutaway';deskCut.visible=false;scene.add(deskCut);
    let deskThickness=18;
    const nutTravel=()=>18-deskThickness;
    const nutAngle=()=>(nutTravel()-.30)*2*Math.PI/3;
    const sectionColors = {'board-body':0x38565d, housing:0x718680, 'fluted-cap':0xbb8756, 'smooth-cap':0xbb8756};
    const sectionMeshes = new Map();
    for (const [id,data] of Object.entries(nativeSections)) {
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(data.position,3));
      geometry.setIndex(data.index);
      setSurfaceNormals(geometry,data);
      const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:sectionColors[id],roughness:.8,metalness:.03,flatShading:id!=='housing'}));
      mesh.name='Radial section · '+parts.find(part=>part.id===id).label;
      scene.add(mesh); sectionMeshes.set(id,mesh);mesh.position.z=.30;
    }
    const outlineData=JSON.parse($('tooth-outlines').textContent);
    const threadOutlines=new Map();
    for(const id of ['lower','upper','cap','nut']){
      const data=outlineData[id==='nut'?'nut-root':id];
      const g=new T.Group();
      for(const segment of data.curves.slice(0,1)){
        const curve=id==='nut'?segment.filter(row=>row[0]<=100):segment;
        if(curve.length<2)continue;
        const points=[];
        function mark(row,index){
          const yaw=(data.theta0+row[0])*Math.PI/180,r=data.r+.025*data.sign;
          points.push(new T.Vector3(r*Math.cos(yaw),data.cy+r*Math.sin(yaw),row[index]));
        }
        for(let n=curve.length-1;n>=0;n--)mark(curve[n],1);
        curve.forEach(row=>mark(row,2));
        const line=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0xf1b56d}));
        g.add(line);
      }
      g.visible=false;scene.add(g);threadOutlines.set(id,g);if(id!=='nut')g.position.z=.30;
    }
    $('outline-toggle').addEventListener('change',()=>updateFrame());
    const wallContent=JSON.parse(new TextDecoder().decode(gunzipSync(window.viewerAssets['housing-views'])));
    const wallMeshes=new Map();
    for(const key of ['wall','wall-section']){
      const data=wallContent[key], geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
      geo.setIndex(data.indices);setSurfaceNormals(geo,data);
      let start=0;
      data.counts.forEach((count,i)=>{if(count)geo.addGroup(start,count,i);start+=count;});
      const colors=key==='wall'?[0x788884,0xd5b38a,0x38948f]:[0x526b68,0x718882,0x38948f];
      const materials=colors.map((color,i)=>new T.MeshStandardMaterial({color,roughness:.85,flatShading:i!==0}));
      const mesh=new T.Mesh(geo,materials);
      mesh.name=key==='wall'?'Housing · interior cutaway':'Housing · transverse section at −11 mm';
      mesh.visible=false;scene.add(mesh);wallMeshes.set(key,mesh);mesh.position.z=.30;
    }
    const usbMeshes=new Map();
    const colours={
      desk:[0xaa7646,0xc89f70], housing:[0x596f68,0x788d85],
      'fluted-cap':[0x875e3f,0xa67e5c], 'smooth-cap':[0x875e3f,0xa67e5c],
      glass:[0x283f48,0x395259], board:[0x39644c,0x50806c], socket:[0x63716e,0x879893],
      structure:[0x748383,0x9eadab], plug:[0x976543,0xb98559], flex:[0xde8b49,0xe3995a]
    };
    const mkMaterials=(palette,smooth=false)=>palette.map((color,i)=>new T.MeshStandardMaterial({color,roughness:.84,metalness:.03,flatShading:!smooth||i!==0}));
    for(const [key,rows] of Object.entries(JSON.parse($('usb-exit-mesh').textContent))){
      const owner=['plug','flex'].includes(key)?'board-ribbon':key;
      const group=new T.Group();
      for(const row of rows){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(row.v,3));geo.setIndex(row.f);
        geo.addGroup(0,row.n,0);geo.addGroup(row.n,row.f.length-row.n,1);setSurfaceNormals(geo,row);
        group.add(new T.Mesh(geo,mkMaterials(colours[row.role||key],key==='housing')));
      }
      group.name='USB exit section · '+key;group.visible=false;scene.add(group);usbMeshes.set(key,{group,owner});
    }
    const slotTicks=new T.Group();
    for(const run of [
      [[10,-30.5,11.10],[13.7,-30.5,11.10]],[[.2,-30.5,-6.90],[13.7,-30.5,-6.90]],
      [[13.4,-30.5,-6.90],[13.4,-30.5,11.10]],
      [[13.12,-30.5,-6.31],[13.4,-30.5,-6.90],[13.68,-30.5,-6.31]],
      [[13.12,-30.5,10.51],[13.4,-30.5,11.10],[13.68,-30.5,10.51]]
    ]){
      const m=new T.Line(new T.BufferGeometry().setFromPoints(run.map(p=>new T.Vector3(...p))),
        new T.LineBasicMaterial({color:0xa9d3ca,depthTest:false}));m.renderOrder=5;slotTicks.add(m);
    }
    slotTicks.name='USB window · 18 mm';slotTicks.visible=false;scene.add(slotTicks);
    const levelLine=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(.23,-35,0),new T.Vector3(.23,-14,0)]),
      new T.LineDashedMaterial({color:0x087f80,dashSize:.47,gapSize:.21,depthTest:false}));
    levelLine.computeLineDistances();levelLine.name='Measured bend level · desktop';levelLine.renderOrder=4;levelLine.visible=false;scene.add(levelLine);
    const bearingData=JSON.parse(new TextDecoder().decode(gunzipSync(window.viewerAssets['bearing-data'])));
    const bearingGroups={section:new Map(),clamp:new Map(),underside:new Map()};
    const bearingLabels=parts.reduce((out,p)=>{out[p.id]=p.label;return out;},{});
    for(const [view,set] of Object.entries(bearingData)){
      for(const [id,row] of Object.entries(set)){
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(row.v,3));
        geo.setIndex(row.f);geo.addGroup(0,row.n,0);geo.addGroup(row.n,row.f.length-row.n,1);
        setSurfaceNormals(geo,row);
        const owner=id.split(':')[0];
        const fill={nut:[0x59645a,0x889d87],housing:[0x566d65,0x749083],desk:[0xab8058,0xccac81],
          'board-body':[0x283f48,0x395259],'fluted-cap':[0x835a3d,0xaf835e],'smooth-cap':[0x835a3d,0xaf835e]};
        const palette=fill[owner].slice();
        if(view==='underside'&&id==='housing')palette[1]=palette[0];
        const materials=mkMaterials(palette,owner==='housing');
        const mesh=new T.Mesh(geo,materials);
        mesh.name='Seat '+view+' · '+bearingLabels[owner]+(owner==='nut'?' · '+id.split(':')[1]:'');
        mesh.visible=false;scene.add(mesh);bearingGroups[view].set(id,mesh);
      }
    }
    const channelColors={housing:[0x526561,0x84958e],'fluted-cap':[0x866343,0xc1a074],'smooth-cap':[0x866343,0xc1a074],boot:[0x3b4447,0xa4afb0],rst:[0x3b4447,0xa4afb0]};
    const channelMeshes=new Map();
    for(const [key,row] of Object.entries(window.buttonChannels)){
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(row.v,3));geo.setIndex(row.f);
      geo.addGroup(0, row.n, 0); geo.addGroup(row.n, row.f.length-row.n, 1); geo.computeVertexNormals();
      const object=new T.Mesh(geo,mkMaterials(channelColors[key]));object.name='Pin channel · '+key;object.visible=false;scene.add(object);channelMeshes.set(key,object);
    }
    const boreEdge=new T.Group();
    for(const [start,end] of [[-180.0, -112.9519], [-66.1227, 180.0]]){
      const points=[];
      const samples=Math.ceil((end-start)*2);
      for(let i=0;i<=samples;i++){
        const bearing=(start+(end-start)*i/samples)*Math.PI/180;
        points.push(new T.Vector3(27*Math.cos(bearing),27*Math.sin(bearing),0));
      }
      const arc=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0x66daca,depthTest:false}));
      arc.renderOrder=8;boreEdge.add(arc);
    }
    boreEdge.name='Seat · nominal bore edge contact';boreEdge.visible=false;scene.add(boreEdge);
    // In radial section the contact is a single point. A screen-space dot follows that intersection.
    const stopLine=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(Math.sqrt(27.8**2-.4**2),-.012,11.1),new T.Vector3(Math.sqrt(28.28**2-.4**2),-.012,11.1)]),new T.LineBasicMaterial({color:0xc75937,depthTest:false}));
    stopLine.name='Contact edge · bezel stop';stopLine.visible=false;stopLine.renderOrder=8;scene.add(stopLine);
    const overlay=$('section-overlay');
    const annotationSpecs=[
      {who:'cap',label:'Inner edge +0.72 mm',at:[23.84,.39,12.520],caption:[22.88,.39,13.76],align:'end'},
      {who:'cap',label:'Face +0.90 mm',at:[26.3,.39,12.700],caption:[27.45,.39,14.4],align:'start'},
      {who:'cap',label:'Outer edge C0.50 × 45°',at:[30.57,.39,12.450],caption:[31.53,.39,13.40],align:'end'},
      {who:'gap',label:'Nominal gap 0.10 mm',at:[25.9,.39,11.850],caption:[24.9,.39,9.55],align:'end'},
      {who:'glass',label:'Glass surface',at:[23.35,.39,11.80],caption:[20.45,.39,12.25],align:'end'}
    ];
    const nutPlane=(r,z)=>[r*Math.cos(Math.PI/12),r*Math.sin(Math.PI/12),z];
    for(const measure of wallContent.measurements)for(const pt of [measure.at,measure.caption,...(measure.dimension||[])])pt[2]+=.30;
    annotationSpecs.push(
      {who:'bearing-slope',label:'Sloped housing',at:[27.42,-.012,0.42000000000000454],caption:[25.15,-.012,1.94],align:'end'},
      {who:'bearing-nut',label:'Locknut on plywood',at:[28.2,-.012,-18],caption:[32.1,-.012,-20.5],align:'start'},
      {who:'bearing-ply',label:'Hole edge contact',at:[27,-.012,0],caption:[26,-.012,-2.2],align:'end'},
      {who:'bearing-stop',label:'Bezel hard stop',at:[Math.sqrt(28.04**2-.4**2),-.012,11.1],caption:[31.7,-.012,8.6],align:'start'},
      {who:'bearing-skirt',label:'Skirt gap 0.20 mm',at:[30,-.012,.10],caption:[32,-.012,1.9],align:'start'},
      {who:'bearing-glass',label:'Glass clearance 0.10 mm',at:[25.5,-.012,11.85],caption:[23.9,-.012,14.2],align:'end'},
      {who:'bearing-relief',label:'USB interruption',at:[0,-27,0],caption:[20,-32.8,0],align:'start'},
      {who:'bearing-face',label:'Seat contact line',at:[-27/Math.sqrt(2),27/Math.sqrt(2),0],caption:[-23,26.8,0],align:'end'},
      {who:'window',label:'18.00 mm',at:[13.4,-30.5,2.1],caption:[15.0,-30.5,3.1],align:'start'},
      {who:'usb-glass',label:'Glass +11.80 mm',at:[.21,-25,11.8],caption:[.21,-17.3,15.1],align:'start'},
      {who:'usb-plug',label:'Head envelope',at:[.21,-26.5,4.65],caption:[.21,-29.2,7.33],align:'end'},
      {who:'usb-wire',label:'Flex route',at:[.21,-18,-3.0],caption:[.21,-14.85,-4.2],align:'start'},
      {who:'usb-floor',label:'USB slot floor',at:[.21,-24.6,-6.90],caption:[.21,-28.7,-8.60],align:'end'},
      {who:'usb-edge',label:'Ø54 hole edge',at:[.21,-26.99926,0],caption:[.21,-30.0,-3.35],align:'end'},
      {"who": "buttons", "label": "BOOT", "at": [30.82, 0.40107, 5.2], "caption": [30.3, 6.5, 10.3], "align": "start", "housingAt": [29.0, 0.40082, 5.2]},
      {"who": "buttons", "label": "RST", "at": [27.92774, -12.63509, 5.2], "caption": [25.8, -18.0, 10.3], "align": "end", "housingAt": [26.27816, -11.86615, 5.2]},
      {"who": "actuator", "label": "BOOT", "at": [24.731887622773876, 0.4002465695498095, 5.2000012410920755], "caption": [20.5, 4.1, 5.2], "align": "end"},
      {"who": "actuator", "label": "RST", "at": [22.635748601234738, -10.168271270632236, 5.20000075644472], "caption": [19.0, -15.0, 5.2], "align": "end"},
      ...wallContent.measurements,
      {who:'nut',label:'Desk side · C1.00 × 45°',at:nutPlane(30.5,-18.50),caption:nutPlane(34,-17.05),align:'start'},
      {who:'nut',label:'Hand side · C1.00 × 45°',at:nutPlane(30.5,-26.50),caption:nutPlane(34,-27.95),align:'start'}
    );
    for(const item of annotationSpecs){
      const label=document.createElementNS(overlay.namespaceURI,'text');
      const leader=document.createElementNS(overlay.namespaceURI,'path');
      const dot=document.createElementNS(overlay.namespaceURI,'circle');
      dot.setAttribute('r','2.25');
      dot.setAttribute('fill',item.who==='bearing-ply'?'#087b75':'#354c48');
      if(item.who==='bearing-ply')dot.setAttribute('r','3.3');
      dot.setAttribute('stroke','#f4f1e7');
      dot.setAttribute('stroke-width','0.8');
      label.textContent=item.label;
      label.setAttribute('text-anchor',item.align);
      label.setAttribute('dominant-baseline','middle');
      const halo=leader.cloneNode();
      halo.style.stroke='#f4f1e7';halo.style.strokeWidth='2.5px';
      overlay.append(halo,leader,dot,label);
      let dimensionLine;
      if(item.dimension){
        dimensionLine=document.createElementNS(overlay.namespaceURI,'path');
        dimensionLine.style.stroke='#f7e6ba';dimensionLine.style.strokeWidth='2.5px';
        overlay.insertBefore(dimensionLine,halo);
      }
      Object.assign(item,{leader,halo,dot,label,dimensionLine});
    }
    const screenPoint=coords=>{
      const point=new T.Vector3(...coords).project(camera);
      return [(point.x+1)*stage.clientWidth/2,(1-point.y)*stage.clientHeight/2];
    };
    function refreshSection(){
      const currentView=$('view').value;
      const edgeDetail=currentView==='bearing-detail',withBezel=currentView==='bearing-section';
      const bearingSection=withBezel||edgeDetail,bearingBase=currentView==='bearing-underside';
      const bearingFull=currentView==='bearing-clamp', bearingActive=bearingSection||bearingBase||bearingFull;
      const enabled=id=>parts.find(p=>p.id===id).on;
      const channelActive=currentView==='buttons-section';
      $('toggle-button-section').textContent=channelActive?'Exterior view':'Channel section';
      for(const [id,obj] of channelMeshes){obj.visible=channelActive&&enabled(['rst','boot'].includes(id)?'board-body':id);}
      const bearingCap=optionalCaps.find(enabled);
      $('button-instruction').textContent=bearingCap?'Remove the bezel to reach RST and BOOT.':'Insert a Ø0.8 mm blunt pin horizontally through the housing port.';
      for(const b of document.querySelectorAll('[data-button-bezel]'))b.setAttribute('aria-pressed',String(b.dataset.buttonBezel===(bearingCap||'off')));
      const bearingVisible={
        'bearing-slope':edgeDetail&&enabled('housing'),
        'bearing-nut':bearingFull&&enabled('nut')&&enabled('desk'),
        'bearing-ply':(bearingSection||bearingFull)&&enabled('housing')&&enabled('desk'),
        'bearing-skirt':bearingSection&&enabled('desk')&&!!bearingCap,
        'bearing-stop':(withBezel||bearingFull)&&enabled('housing')&&!!bearingCap,
        'bearing-glass':withBezel&&enabled('board-body')&&!!bearingCap,
        'bearing-relief':bearingBase&&enabled('housing'),
        'bearing-face':bearingBase&&enabled('housing')
      };
      for(const [id,node] of bearingGroups.section){node.visible=bearingSection&&enabled(id);if(id==='desk')node.scale.z=deskThickness/18;}
      for(const [id,node] of bearingGroups.clamp){
        const [owner,thickness]=id.split(':');node.visible=bearingFull&&enabled(owner)&&(!thickness||Number(thickness)===deskThickness);
        if(owner==='desk')node.scale.z=deskThickness/18;
      }
      for(const [id,node] of bearingGroups.underside)node.visible=bearingBase&&enabled(id);
      boreEdge.visible=bearingBase&&enabled('housing');stopLine.visible=bearingVisible['bearing-stop'];
      $('bearing-note').hidden=!bearingActive;
      if(bearingActive){
        $('bearing-full').setAttribute('aria-pressed',String(bearingFull));$('bearing-side').setAttribute('aria-pressed',String(withBezel));$('bearing-zoom').setAttribute('aria-pressed',String(edgeDetail));$('bearing-base').setAttribute('aria-pressed',String(bearingBase));
        for(const btn of document.querySelectorAll('[data-bearing-bezel]'))btn.setAttribute('aria-pressed',String(btn.dataset.bearingBezel===(bearingCap||'off')));
        $('bearing-caption').textContent=bearingFull?'The locknut clamps the plywood against the sloped housing at the hole edge.':bearingBase?'Teal traces 313.2° of nominal contact along the Ø54 mm hole edge. The seat continues to the sides of the USB opening.':'Section through the centre of the Ø54 mm cutout. The slope meets the upper edge of the hole, and the bezel stops on the housing.';
      }
      const usbActive=currentView==='usb-exit';
      $('usb-exit-note').hidden=!usbActive;
      for(const [key,{group,owner}] of usbMeshes){
        group.visible=usbActive&&parts.find(p=>p.id===owner).on;
        if(key==='desk')group.scale.z=deskThickness/18;
      }
      const usbVisible=owner=>usbActive&&parts.find(p=>p.id===owner).on;
      levelLine.visible=usbVisible('board-ribbon');
      const showSlot=currentView==='usb-window'&&parts.find(p=>p.id==='housing').on;
      slotTicks.visible=showSlot;
      const nutProfile=currentView==='nut-section',showNutLabels=nutProfile&&nutPart.on;
      nutSection.visible=showNutLabels;
      nutSection.rotation.z=nutAngle();nutSection.position.z=nutTravel();
      const grooveActive=currentView==='driver-grooves', gripActive=currentView==='bezel-grip';
      $('grip-note').hidden=!gripActive;
      $('groove-note').hidden=!grooveActive;
      const showDesk=currentView==='desk-fit',showThreads=currentView==='lower-thread';
      $('desk-fit-note').hidden=!(showDesk||showThreads);
      $('desk-controls').hidden=!showDesk;
      $('thread-length-note').hidden=!showThreads;
      $('desk-view-alternate').textContent=showDesk?'Inspect lower thread':'Return to assembly';
      const cutDesk=showDesk&&$('desk-cut-toggle').checked;
      deskCut.visible=cutDesk&&deskPart.on;
      deskPart.mesh.scale.z=deskCut.scale.z=deskThickness/18;
      nutPart.mesh.position.z=nutTravel();nutPart.mesh.rotation.z=nutAngle();
      const drawnNut=threadOutlines.get('nut');
      drawnNut.position.z=nutTravel();drawnNut.rotation.z=nutAngle();
      const threadActive=currentView==='thread-ends';
      $('usb-window-note').hidden=!['usb-window','usb-corner','usb-seat','usb-edge','usb-edge-right'].includes(currentView);
      $('window-seat').setAttribute('aria-pressed',String(currentView==='usb-seat'));
      $('window-left').setAttribute('aria-pressed', String(currentView==='usb-edge'));
      $('window-right').setAttribute('aria-pressed', String(currentView==='usb-edge-right'));
      $('window-detail').textContent=currentView!=='usb-window'?'Full window':'Corner detail';
      $('usb-cable-toggle').checked=parts.find(p=>p.id==='board-ribbon').on;
      $('guide-flex').checked=$('usb-cable-toggle').checked;
      $('thread-note').hidden=!threadActive;
      $('outline-control').hidden=!threadOutlines.has(selectedThread);
      $('outline-reference').textContent=(selectedThread==='nut'?'0.025':selectedThread==='lower'?'0.20':'0.10')+' mm from root';
      for(const [id,outline] of threadOutlines){
        const owner=id==='nut'?'nut':id==='cap'?favoriteCap:'housing';
        outline.visible=threadActive&&selectedThread===id&&$('outline-toggle').checked&&parts.find(p=>p.id===owner).on;
      }
      threadLight.visible=threadActive||grooveActive||gripActive||currentView==='buttons';
      threadLight.intensity=gripActive?2.25:1.65;
      if(threadActive||grooveActive||gripActive||currentView==='buttons'){
        const yaw=Math.atan2(camera.position.y-controls.target.y,camera.position.x-controls.target.x)-(gripActive?1.40:1.0);
        threadLight.position.set(80*Math.cos(yaw),80*Math.sin(yaw),gripActive?28:45).add(controls.target);
        threadLight.target.position.copy(controls.target);
      }
      locknutLight.visible=currentView==='nut'||currentView==='nut-mounted'||nutProfile;
      $('nut-note').hidden=!locknutLight.visible;
      for(const btn of document.querySelectorAll('[data-nut-view]'))btn.setAttribute('aria-pressed',String(btn.dataset.nutView===currentView));
      const active=currentView==='section',wallActive=wallMeshes.has(currentView);
      const wallOn=parts.find(p=>p.id==='housing').on;
      for(const [key,mesh] of wallMeshes)mesh.visible=wallOn&&currentView===key;
      $('wall-note').hidden=currentView!=='wall';
      $('wall-section-note').hidden=currentView!=='wall-section';
      const activeCap=parts.some(p=>p.on&&optionalCaps.includes(p.id));
      const glassOn=parts.find(p=>p.id==='board-body').on;
      for(const p of parts){
        p.mesh.visible=p.on&&!channelActive&&!bearingActive&&!usbActive&&(!nutProfile||p.id!=='nut')&&!active&&(!wallActive||p.id!=='housing')&&(!cutDesk||p.id!=='desk');
        if(sectionMeshes.has(p.id))sectionMeshes.get(p.id).visible=p.on&&active;
      }
      $('section-note').hidden=!active;
      const showButtons=currentView==='buttons'&&wallOn&&!activeCap,showActuators=currentView==='buttons-section'&&enabled('board-body');
      const showWallLabels=currentView==='wall-section'&&wallOn;
      overlay.toggleAttribute('hidden',!active&&!showWallLabels&&!showNutLabels&&!usbActive&&!showSlot&&!bearingActive&&!showButtons&&!showActuators);
      if(!active&&!showWallLabels&&!showNutLabels&&!usbActive&&!showSlot&&!bearingActive&&!showButtons&&!showActuators)return;
      camera.updateMatrixWorld();
      for(const item of annotationSpecs){
        const visible=item.who==='actuator'?showActuators:item.who==='buttons'?showButtons:item.who.startsWith('bearing-')?bearingVisible[item.who]:item.who==='window'?showSlot:item.who.startsWith('usb-')?usbVisible(item.who==='usb-edge'?'desk':item.who==='usb-floor'?'housing':item.who==='usb-glass'?'board-body':'board-ribbon'):item.who==='nut'?showNutLabels:item.who==='wall'?showWallLabels:active&&(item.who==='gap'?(activeCap&&glassOn):item.who==='cap'?activeCap:glassOn);
        if(item.dimensionLine){
          item.dimensionLine.style.display=visible?'':'none';
          if(visible){
            const [a,b]=item.dimension.map(screenPoint);
            item.dimensionLine.setAttribute('d','M '+a[0]+' '+a[1]+' L '+b[0]+' '+b[1]);
          }
        }
        item.label.style.display=item.leader.style.display=item.halo.style.display=item.dot.style.display=visible?'':'none';
        if(!visible)continue;
        const projectPoint=coords=>item.who==='bearing-nut'?screenPoint([coords[0],coords[1],coords[2]+nutTravel()]):item.who==='nut'?screenPoint(new T.Vector3(...coords).applyAxisAngle(camera.up,nutAngle()).add(new T.Vector3(0,0,nutTravel())).toArray()):screenPoint(coords);
        const target=item.who==="buttons"&&!activeCap?item.housingAt:item.at;
        const [px,py]=projectPoint(target);
        item.dot.setAttribute('cx',px);item.dot.setAttribute('cy',py);
        let [lx,ly]=projectPoint(item.caption);
        const toRight=item.align==='start';
        const labelWidth=item.label.getComputedTextLength();
        lx=Math.max(toRight?9:labelWidth+9, Math.min(stage.clientWidth-(toRight?labelWidth+9:9),lx));
        ly=Math.max(12,Math.min(stage.clientHeight-12,ly));
        item.label.setAttribute('x',lx);
        item.label.setAttribute('y',ly);
        const end=lx+(toRight?-4:4);
        const path='M '+px+' '+py+' L '+(end+(toRight?-6:6))+' '+ly+' L '+end+' '+ly;
        item.leader.setAttribute('d',path);item.halo.setAttribute('d',path);
      }
    }
    applySection=refreshSection;
    function openSection(){
      const enabled=parts.filter(p=>p.on).map(p=>p.id);
      if(!enabled.includes('board-body')||!enabled.some(id=>optionalCaps.includes(id))){
        for(const p of parts)if(p.id==='board-body'||p.id===favoriteCap||p.id==='housing')p.on=true;
      }
      restoreView('section');refresh();
    }

    let baseHeight=100;
    let queued=false;
    function render() {
      queued=false;
      refreshSection();
      renderer.render(scene,camera);
    }
    updateFrame=()=>{if(!queued){queued=true;requestAnimationFrame(render);}};
    const direction = {
      iso:new T.Vector3(1.05,-1.40,1.03),top:new T.Vector3(0,-.00001,1),
      bottom:new T.Vector3(0,-.00001,-1),side:new T.Vector3(.00001,-1,0)
    };
    function project() {
      const w=Math.max(stage.clientWidth,1),h=Math.max(stage.clientHeight,1);
      camera.top=baseHeight/2;camera.bottom=-camera.top;
      camera.right=camera.top*w/h;camera.left=-camera.right;
      camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);
    }
    const threadDirection=(deg,radius,z,cy,internal,eye,span,pitch)=>{
      const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a),v=internal?-1:1,tangent=internal?.55:.12;
      return {center:[radius*c,cy+radius*s,z],direction:[v*c+tangent*s,v*s-tangent*c,pitch],height:span,width:span*1.85,eyeDistance:eye};
    };
    const threadViews={
      lower:threadDirection(38,25.85,-28.13,0,false,76,10.2,.045),
      'lower-exit':threadDirection(303,26.45,-11.05,0,false,76,19,.12),
      'usb-edge':threadDirection(292,28.55,8.5,.4,false,58,10,.12),
      upper:threadDirection(30,28.5,8.15,.4,false,72,14,.085),
      cap:threadDirection(144,28.45,7.2,.4,true,22,9,-.48),
      nut:threadDirection(12,26.45,-26.79,0,true,20,9.7,-.08)
    };
    function openThread(id){
      selectedThread=id;
      const partId=id==='cap'?favoriteCap:id==='nut'?'nut':'housing';
      for(const p of parts)p.on=p.id===partId;
      for(const button of document.querySelectorAll('[data-thread-target]'))button.setAttribute('aria-pressed',String(button.dataset.threadTarget===id));
      $('filter').value='';setFilter();restoreView('thread-ends');refresh();
    }
    for(const button of document.querySelectorAll('[data-thread-target]'))button.addEventListener('click',()=>openThread(button.dataset.threadTarget));
    $('bearing-window').addEventListener('click',()=>openWindow('usb-seat'));
    $('window-left').addEventListener('click',()=>openWindow('usb-edge'));
    $('window-right').addEventListener('click',()=>openWindow('usb-edge-right'));
    $('window-seat').addEventListener('click',()=>openWindow('usb-seat'));
    $('inspect-opening').addEventListener('click',()=>openWindow('usb-window'));
    $('inspect-exit').addEventListener('click',openUsbExit);
    function openBearing(view,keepParts=false){
      if(!keepParts){
        const withoutCap=['bearing-section','bearing-detail','bearing-clamp'].includes($('view').value)&&!parts.some(p=>p.on&&optionalCaps.includes(p.id));
        const enabled=view==='bearing-underside'?['housing']:['housing','desk','board-body',...(withoutCap?[]:[favoriteCap]),...(view==='bearing-clamp'?['nut']:[])];
        for(const p of parts)p.on=enabled.includes(p.id);
      }
      $('filter').value='';setFilter();restoreView(view);refresh();
    }
    $('bearing-zoom').addEventListener('click',()=>openBearing('bearing-detail'));
    $('bearing-side').addEventListener('click',()=>openBearing('bearing-section'));
    $('bearing-full').addEventListener('click',()=>openBearing('bearing-clamp'));
    $('bearing-base').addEventListener('click',()=>openBearing('bearing-underside'));
    $('bearing-usb').addEventListener('click',()=>openUsbExit());
    for(const btn of document.querySelectorAll('[data-bearing-bezel]'))btn.addEventListener('click',()=>{
      if(btn.dataset.bearingBezel!=='off')favoriteCap=btn.dataset.bearingBezel;
      for(const p of parts)if(optionalCaps.includes(p.id))p.on=p.id===btn.dataset.bearingBezel;
      refresh();
    });

    function openUsbExit(){
      for(const p of parts)p.on=[favoriteCap,'housing','desk','board-body','board-ribbon'].includes(p.id);
      $('filter').value='';setFilter();restoreView('usb-exit');refresh();
    }
    function openWindow(view='usb-window'){
      for(const p of parts)p.on=p.id==='housing'||(p.id==='board-ribbon'&&['usb-window','usb-corner'].includes(view));
      $('filter').value='';setFilter();restoreView(view);refresh();
    }
    $('guide-flex').addEventListener('change',()=>{parts.find(p=>p.id==='board-ribbon').on=$('guide-flex').checked;refresh();});
    $('usb-cable-toggle').addEventListener('change',()=>{
      parts.find(p=>p.id==='board-ribbon').on=$('usb-cable-toggle').checked;refresh();
    });
    $('window-detail').addEventListener('click',()=>restoreView($('view').value==='usb-window'?'usb-corner':'usb-window'));
    const grooveAxes=[[15.73,-14.5],[15.73,14.5],[-21.27,.4]];
    function grooveCamera([x,y]){
      const length=Math.hypot(x,y),dx=x/length,dy=y/length;
      return {center:[22.35*dx,22.35*dy,-26.55],direction:[-dx+.12*dy,-dy-.12*dx,-.72],height:16,width:26,eyeDistance:28};
    }
    const grooveViews=[...grooveAxes.map(grooveCamera),{center:[0,0,-23],direction:[.2,-.22,-1],height:62,width:66,eyeDistance:120}];
    let activeGroove=0;
    function openGroove(index){
      activeGroove=index;
      for(const btn of document.querySelectorAll('[data-groove]'))btn.setAttribute('aria-pressed',String(Number(btn.dataset.groove)===index));
      isolateHousing('driver-grooves');
    }
    for(const btn of document.querySelectorAll('[data-groove]'))btn.addEventListener('click',()=>openGroove(Number(btn.dataset.groove)));
    let gripMode='installed';
    const gripViews={
      installed:{center:[0,.4,7.4],direction:[.30,-1,.59],height:52,width:78,eyeDistance:125},
      ring:{center:[0,.4,6.0],direction:[.30,-1,.56],height:49,width:73,eyeDistance:110},
      detail:{center:[7.69,-28.30,10.95],direction:[.85,-.53,.80],height:8.1,width:21.5,eyeDistance:65}
    };
    function showGrip(mode,enter=false){
      gripMode=mode;
      if(enter)favoriteCap='fluted-cap';
      for(const button of document.querySelectorAll('[data-grip-view]'))button.setAttribute('aria-pressed',String(button.dataset.gripView===mode));
      if(mode==='installed'){installed('bezel-grip');return;}
      for(const part of parts)part.on=part.id===favoriteCap;
      $('filter').value='';setFilter();restoreView('bezel-grip');refresh();
    }
    for(const button of document.querySelectorAll('[data-grip-view]'))button.addEventListener('click',()=>showGrip(button.dataset.gripView));
    const detailViews={
      'bearing-detail':{center:[27.5,0,.30],direction:[0,-1,0],height:6.8,width:11.8,eyeDistance:48},
      'bearing-section':{center:[27.2,.4,5.6],direction:[.015,-1,.035],height:23,width:30,eyeDistance:65},
      'bearing-clamp':{center:[27.0,.4,-7.7],direction:[.015,-1,.026],height:48,width:40,eyeDistance:85},
      'bearing-underside':{center:[0,.4,0],direction:[.04,-.26,-1],height:70,width:86,eyeDistance:135},
      'usb-exit':{center:[.20,-24.2,2.1],direction:[1,0,0],height:29,width:34,eyeDistance:72},
      'desk-fit':{center:[0,0,-9],direction:[.13,-1,.19],height:55,width:105,eyeDistance:160},
      'lower-thread':{center:[0,0,-18.7],direction:[.35,-1,.17],height:39,width:70,eyeDistance:125},
      'usb-edge':{center:[-10,-24.8,.4],direction:[.38,-1,-.12],height:10.5,width:13,eyeDistance:58},
      'usb-edge-right':{center:[10.4,-24.8,.4],direction:[-.38,-1,-.12],height:10.5,width:13,eyeDistance:58},
      'usb-seat':{center:[1,-24.5,.9],direction:[.38,-1,-.23],height:24,width:38,eyeDistance:85},
      'usb-window':{center:[.2,-25.2,1.8],direction:[.055,-1,.10],height:26,width:39,eyeDistance:72},
      'usb-corner':{center:[-7.25,-24.1,-6.75],direction:[.63,-1,.43],height:7,width:11,eyeDistance:36},
      wall:{center:[0,5,-9],direction:[.22,-1,.35],height:59,width:78,eyeDistance:120},
      'wall-section':{center:[0,0,-11],direction:[0,-.00001,1],height:73,width:100,eyeDistance:110},
      'nut-section':{center:nutPlane(29.5,-22.5),direction:[.35,-.95,.085],height:16,width:25,eyeDistance:64},
      nut:{center:[0,0,-22.5],direction:[.52,-1,-.65],height:49,width:77,eyeDistance:115},
      'nut-mounted':{center:[0,0,-20],direction:[.58,-1,-.77],height:72,width:96,eyeDistance:145},
      section:{center:[24.65,.4,10.7],direction:[.06,-1,.022],height:8.25,width:18,eyeDistance:45},
      front:{center:[0,.4,6.5],direction:[3,-52,146],height:70.5,eyeDistance:155},
      inside:{center:[0,0,-8],direction:[30,-29,135],height:76,eyeDistance:141},
      root:{center:[15.73,-14.50,-.40],direction:[-.949,.320,.27],height:12,width:18,eyeDistance:18.3},
      root2:{center:[15.73,14.50,-.40],direction:[-.397,-.920,.27],height:12,width:18,eyeDistance:18.3},
      root3:{center:[-21.27,.40,-.40],direction:[.91,.42,.27],height:12,width:18,eyeDistance:18.3},
      repair:{center:[8.8,-20.4,-2.7],direction:[-.85,-.45,.25],height:11,width:16,eyeDistance:14},
      pockets:{center:[.2,-20.3,3.6],direction:[.1,25,11],height:24,width:43.5,eyeDistance:27.32},
      seat:{center:[-21.27,.40,-3.45],direction:[.77,-.52,-.39],height:18,eyeDistance:22},
      'buttons-section':{center:[25.6,-6.6,4.9],direction:[.09,-.29,1],height:22,width:32,eyeDistance:65},
      buttons:{"center": [28.2, -5.4, 4.9], "direction": [0.976, -0.216, 0.12], "height": 19.5, "width": 32, "eyeDistance": 75},
      guide:{center:[.2,-20,-28.8],direction:[0,.015,-1],height:12.8,width:17,eyeDistance:32},
      'guide-oblique':{center:[.2,-20,-28.8],direction:[.37,1,-1.8],height:13.4,width:18,eyeDistance:31}
    };
    function fit() {
      refreshSection();
      $('seat-note').hidden = $('view').value !== 'root';
      $('button-note').hidden=!['buttons','buttons-section'].includes($('view').value);
      $('guide-note').hidden = !['guide','guide-oblique'].includes($('view').value);
      const detail=$('view').value==='thread-ends'?threadViews[selectedThread]:$('view').value==='driver-grooves'?grooveViews[activeGroove]:$('view').value==='bezel-grip'?gripViews[gripMode]:detailViews[$('view').value];
      if(detail){
        controls.target.set(...detail.center);
        const line=new T.Vector3(...detail.direction).normalize();
        if(!['desk-fit','usb-exit','bearing-detail','bearing-section','bearing-clamp','bearing-underside','nut','nut-mounted','nut-section'].includes($('view').value)&&!($('view').value==='thread-ends'&&selectedThread==='nut'))controls.target.z+=.30;
        if(($('view').value==='thread-ends'&&selectedThread==='nut')||$('view').value==='nut-section'){
          controls.target.applyAxisAngle(camera.up,nutAngle());line.applyAxisAngle(camera.up,nutAngle());
          controls.target.z+=nutTravel();
        }
        if($('view').value==='nut'||$('view').value==='nut-mounted')controls.target.z+=nutTravel();
        camera.position.copy(controls.target).addScaledVector(line,detail.eyeDistance);
        baseHeight=Math.max(detail.height,(detail.width||detail.height)*stage.clientHeight/Math.max(1,stage.clientWidth));
        camera.zoom=1;camera.lookAt(controls.target);project();controls.update();updateFrame();
        return;
      }
      const d=(direction[$('view').value] || direction.iso).clone().normalize();
      const right=new T.Vector3().crossVectors(camera.up,d).normalize();
      const up=new T.Vector3().crossVectors(d,right).normalize();
      const b=new T.Box3();
      const v=new T.Vector3();
      const items=parts.some(p => p.on)?parts.filter(p => p.on):parts.filter(p => p.visible);
      for (const p of items) {
        for (const mesh of p.mesh.children) {
          mesh.updateWorldMatrix(true,false);const box=mesh.geometry.boundingBox;
          for (const x of [box.min.x,box.max.x]) for (const y of [box.min.y,box.max.y]) for (const z of [box.min.z,box.max.z]) {
            v.set(x,y,z).applyMatrix4(mesh.matrixWorld); b.expandByPoint(new T.Vector3(v.dot(right),v.dot(up),v.dot(d)));
          }
        }
      }
      const center=b.getCenter(new T.Vector3()), range=b.getSize(new T.Vector3());
      controls.target.copy(right).multiplyScalar(center.x).addScaledVector(up,center.y).addScaledVector(d,center.z);
      camera.position.copy(controls.target).addScaledVector(d,220);
      baseHeight=Math.max(range.y,range.x*stage.clientHeight/Math.max(1,stage.clientWidth),1)*1.19;
      camera.zoom=1;camera.lookAt(controls.target);project();controls.update();updateFrame();
    }
    restoreView = (view='iso') => { $('view').value=view;fit(); };
    $('fit').addEventListener('click', fit);
    function openButtonAccess(cap='off',view='buttons'){
      const section=view==='buttons-section';
      for(const part of parts)part.on=part.id==='housing'||part.id===cap||part.id==='board-body'||(!section&&part.id==='desk');
      if(cap!=='off')favoriteCap=cap;
      $('filter').value='';setFilter();refresh();restoreView(view);
    }
    $('toggle-button-section').addEventListener('click',()=>{
      const cap=optionalCaps.find(id=>parts.find(p=>p.id===id).on)||'off';
      openButtonAccess(cap,$('view').value==='buttons'?'buttons-section':'buttons');
    });
    for(const btn of document.querySelectorAll('[data-button-bezel]'))btn.addEventListener('click',()=>openButtonAccess(btn.dataset.buttonBezel,$('view').value));
    $('open-wall-section').addEventListener('click',()=>isolateHousing('wall-section'));
    $('open-wall').addEventListener('click',()=>isolateHousing('wall'));
    for(const btn of document.querySelectorAll('[data-nut-view]'))btn.addEventListener('click',()=>btn.dataset.nutView==='nut-mounted'?installed('nut-mounted'):focusNut(btn.dataset.nutView));
    function focusNut(view='nut'){
      for (const p of parts) p.on=p.id==='nut';
      $('filter').value='';setFilter();restoreView(view);refresh();
    }
    function setThickness(value){
      deskThickness=Number(value);
      $('thick-range').value=deskThickness;
      const label=deskThickness.toFixed(1).replace(/\.0$/,'');
      $('thick-value').textContent=label+' mm';
      $('desk-spec').textContent=label;
      for(const btn of document.querySelectorAll('[data-thickness]'))btn.setAttribute('aria-pressed',String(Number(btn.dataset.thickness)===deskThickness));
      updateFrame();
    }
    for(const btn of document.querySelectorAll('[data-thickness]'))btn.addEventListener('click',()=>setThickness(btn.dataset.thickness));
    $('thick-range').addEventListener('input',e=>setThickness(e.target.value));
    $('desk-cut-toggle').addEventListener('change',updateFrame);
    $('desk-view-alternate').addEventListener('click',()=>{$('view').value==='desk-fit'?isolateHousing('lower-thread'):installed('desk-fit')});
    setThickness(18);
    function installed(view){
      for(const p of parts)p.on=optionalCaps.includes(p.id)?p.id===favoriteCap:p.visible;
      $('filter').value='';setFilter();restoreView(view);refresh();
    }
    $('view').addEventListener('change', () => {
      const view=$('view').value;
      if(view==='bearing-section'||view==='bearing-detail'||view==='bearing-clamp'||view==='bearing-underside')openBearing(view);
      else if(['buttons','buttons-section'].includes(view))openButtonAccess('off',view);
      else if(view==='usb-exit')openUsbExit();
      else if(view==='bezel-grip')showGrip(gripMode,true);
      else if(view==='driver-grooves')openGroove(activeGroove);
      else if(view==='desk-fit')installed(view);
      else if(view==='lower-thread')isolateHousing(view);
      else if(['usb-window','usb-corner','usb-seat','usb-edge','usb-edge-right'].includes(view))openWindow(view);
      else if(view==='thread-ends')openThread(selectedThread);
      else if(view==='nut'||view==='nut-section')focusNut(view);
      else if(view==='nut-mounted'||(['iso','front'].includes(view)&&parts.filter(p=>p.on).every(p=>['housing','nut','board-ribbon',...optionalCaps].includes(p.id))))installed(view);
      else if(view==='section')openSection();
      else if(['wall','wall-section','inside','pockets','root','root2','root3','repair','guide','guide-oblique','buttons'].includes(view))isolateHousing(view);
      else fit();
    });
    canvas.addEventListener('keydown', ev => {
      if (ev.key === 'Home') { ev.preventDefault();fit(); }
      if (['+','=','-'].includes(ev.key)) {
        ev.preventDefault();camera.zoom=T.MathUtils.clamp(camera.zoom*(ev.key==='-'?.80:1.25),controls.minZoom,controls.maxZoom);
        camera.updateProjectionMatrix();updateFrame();
      }
    });
    controls.addEventListener('change',updateFrame);
    new ResizeObserver(()=>{project();updateFrame();}).observe(stage);
    canvas.addEventListener('webglcontextlost',()=>{problems.textContent='The graphics context was lost. Reload the viewer to restore the model.';problems.hidden=false;});
    selectionReady=true;
    function openViewLink(){
      const view=location.hash .slice(1)||'buttons';
      if(view==='seat'||view==='rim-contact'){openBearing('bearing-detail');} else if(view==='bearing-section'||view==='bearing-detail'||view==='bearing-clamp'||view==='bearing-underside'){openBearing(view);} else if(['buttons','buttons-section'].includes(view)){openButtonAccess('off',view);} else if(view==='usb-exit'){openUsbExit();} else if(view==='bezel-grip'){showGrip('installed',true);} else if(view==='driver-grooves'){openGroove(0);} else if(view==='desk-fit'){installed(view);} else if(view==='lower-thread'){isolateHousing(view);} else if(['usb-window','usb-corner','usb-seat','usb-edge','usb-edge-right'].includes(view)){openWindow(view);} else if(view==='thread-ends'){openThread('lower');} else if(view==='nut'||view==='nut-section'){focusNut(view);} else if(view==='nut-mounted'){installed(view);} else if(view==='section'){openSection();} else if (['wall','wall-section','pockets','root','root2','root3','repair','guide','guide-oblique','buttons'].includes(view)) {
        isolateHousing(view);
      } else if (['iso','front','bottom'].includes(view)) {
        $('assembled').click();
        restoreView(view);
      } else {
        fit();
        refresh();
      }
    }
    window.addEventListener('hashchange',openViewLink);
    openViewLink();
    canvas.dataset.ready='true';
  }
  initialize();
};

/* The hero tyre. Hand-written WebGL2: a lathed tyre and wheel, drawn only when something changes. */
(() => {
  const canvas = document.getElementById('tire');
  if (!canvas) return;
  const hero = canvas.closest('.hero');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) { hero.classList.add('no-gl'); return; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;

  // Real proportions: half width and rim radius relative to the outer radius.
  const TYPES = {
    car:   { id: 0, W: .355, rim: .68, code: '225/45 R17 94W',    spokes: 5, offs: [0, 0], size: 1 },
    truck: { id: 1, W: .30,  rim: .545, code: '315/80 R22.5',      spokes: 10, offs: [-.30, .37], size: .9 },
    otr:   { id: 2, W: .40,  rim: .42, code: '23.5 R25',          spokes: 0, offs: [0, 0], size: 1.04 }
  };

  const NOISE = `
  float groove(float d,float w,float s){return smoothstep(w-s,w+s,abs(d));}
  float tread(float ang,float t,int k){
    float a=ang/6.2831853; float h=1.; float at=abs(t);
    if(k==0){
      h=min(h,groove(t-.0,.045,.014));
      h=min(h,groove(at-.42,.05,.014));
      float p=fract(a*58.+at*at*1.5-at*.35);
      h=min(h,mix(1.,groove(p-.5,.085,.045),smoothstep(.08,.16,at)));
      float q=fract(a*58.+.5+at*at*1.5-at*.35);
      h=min(h,mix(1.,mix(.45,1.,groove(q-.5,.035,.03)),smoothstep(.5,.54,at)));
    }else if(k==1){
      float z=.028*(abs(fract(a*46.)*4.-2.)-1.);
      h=min(h,groove(at-.24-z,.045,.012));
      h=min(h,groove(at-.66+z,.05,.012));
      float p=fract(a*92.+t*.7);
      h=min(h,mix(.5,1.,groove(p-.5,.08,.05)));
      float q=fract(a*46.);
      h=min(h,mix(1.,groove(q-.5,.10,.04),smoothstep(.86,.9,at)));
    }else{
      float s=step(0.,t);
      float p=fract(a*21.+s*.5+at*.42);
      float w=mix(.12,.25,smoothstep(.05,1.,at));
      h=min(h,groove(p-.5,w,.05));
      float z=0.;
      h=min(h,mix(1.,groove(t-z,.055,.05),.9));
    }
    return h;
  }`;

  const VS = `#version 300 es
  precision highp float; precision highp int;
  layout(location=0) in vec4 a; // angle, x, r, t
  layout(location=1) in vec3 n; // nx, nr, part
  uniform mat4 vp; uniform float spin,z,shell,depth,off; uniform int kind;
  out vec3 P,N; out vec4 S; flat out float part;
  ${NOISE}
  void main(){
    float r=a.z,x=a.y;
    if(n.z<.5&&abs(a.w)<1.25){ float f=1.-smoothstep(1.02,1.25,abs(a.w)); r-=depth*(1.-tread(a.x,a.w,kind))*f; }
    if(n.z>2.5) x+=shell;
    float g=a.x+spin; float s=sin(g),c=cos(g);
    P=vec3(x+off,r*c,r*s+z); N=vec3(n.x,n.y*c,n.y*s);
    S=vec4(a.x,a.z,a.w,x); part=n.z;
    gl_Position=vp*vec4(P,1.);
  }`;

  const FS = `#version 300 es
  precision highp float; precision highp int;
  in vec3 P,N; in vec4 S; flat in float part; out vec4 o;
  uniform vec3 eye; uniform float spin,rim,W,shell,depth,spokes; uniform int kind; uniform sampler2D txt;
  uniform vec4 lines; uniform vec3 cols[4]; uniform float lw;
  ${NOISE}
  vec3 env(vec3 d){
    float up=d.y*.5+.5;
    vec3 c=mix(vec3(.10,.11,.12),vec3(.80,.85,.88),smoothstep(.35,.95,up));
    c+=vec3(1.5)*smoothstep(.55,.8,dot(d,normalize(vec3(-.75,.55,.35))));
    c+=vec3(.9)*smoothstep(.8,.92,dot(d,normalize(vec3(.6,.35,.7))));
    return c;
  }
  float spokeMask(float ang,float r){
    float q=r/rim;
    if(kind==0){
      float k=cos(ang*spokes); // twin spokes
      float w=mix(.34,.17,smoothstep(.2,.9,q));
      float p=abs(fract(ang/6.2831853*spokes)-.5);
      float arm=1.-smoothstep(w-.012/q*.4,w+.012/q*.4,p);
      float slit=smoothstep(.028/q,.045/q,p)+smoothstep(.36,.30,q)+smoothstep(.86,.9,q);
      float m=arm*clamp(slit,0.,1.);
      return max(max(m,1.-smoothstep(.24,.25,q)),smoothstep(.915,.925,q));
    }
    if(kind==1){
      float p=(fract(ang/6.2831853*10.)-.5)*6.2831853/10.*.66;
      return smoothstep(.088,.094,length(vec2(p,q-.66)*vec2(1.,1.)));
    }
    return 1.;
  }
  void main(){
    vec3 V=normalize(eye-P); vec3 n=normalize(N); vec3 col;
    float c=cos(S.x+spin),s=sin(S.x+spin); vec3 T=vec3(0.,-s,c); // along the roll
    vec3 key=normalize(vec3(-.55,.75,.45));
    if(part<.5){
      float at=abs(S.z); vec3 alb=vec3(.030,.031,.034); float ao=1.; float paint=0.; vec3 pc=vec3(0.);
      if(at<1.25){
        float f=1.-smoothstep(1.02,1.25,at); float e=.0022;
        float h=tread(S.x,S.z,kind); float hu=tread(S.x+e,S.z,kind); float ht=tread(S.x,S.z+e/W,kind);
        float D=max(depth,.018);
        n=normalize(n-f*D*((hu-h)/e*T+(ht-h)/e*vec3(1.,0.,0.))*.7);
        ao=mix(1.,mix(.16,1.,h),f);
        for(int i=0;i<4;i++){float d=1.-smoothstep(lw*.46,lw*.54,abs(S.w-lines[i])); if(d>paint){paint=d;pc=cols[i];}}
        paint*=smoothstep(.75,.95,h)*step(at,1.02)*(kind==0?1.:0.);
      }
      if(at>1.12){
        float v=(S.y-rim)/(.955-rim);
        float sgn=S.w<0.?1.:-1.;
        vec2 uv=vec2(sgn*S.x/6.2831853,1.-(v-.24)/.52);
        float m=0.,mu=0.,mv=0.;
        if(uv.y>0.&&uv.y<1.){ vec2 d=vec2(1./4096.,1./384.)*1.5;
          m=texture(txt,uv).r; mu=texture(txt,uv+vec2(d.x,0.)).r-texture(txt,uv-vec2(d.x,0.)).r; mv=texture(txt,uv+vec2(0.,d.y)).r-texture(txt,uv-vec2(0.,d.y)).r; }
        vec3 R=vec3(0.,c,s);
        n=normalize(n+(-mu*sgn*T+mv*R)*.55);
        alb=mix(alb,vec3(.16,.165,.17),m*.75);
        float ring=smoothstep(.0,.012,abs(v-.17))*smoothstep(.0,.012,abs(v-.84));
        ao*=mix(.45,1.,ring);
        ao*=mix(.45,1.,smoothstep(0.,.12,v));
        ao*=.96+.04*sin(S.x*420.)*step(.86,v)*2.;
      }
      alb=mix(alb,pc,paint);
      float dif=max(dot(n,key),0.)*1.9+max(dot(n,normalize(vec3(.6,.25,.8))),0.)*.9;
      float amb=.55+.45*n.y;
      vec3 H=normalize(key+V); float sp=pow(max(dot(n,H),0.),22.)*.16;
      vec3 H2=normalize(normalize(vec3(.7,.35,.6))+V); sp+=pow(max(dot(n,H2),0.),16.)*.07;
      float fr=pow(1.-max(dot(n,V),0.),4.)*.10;
      col=(alb*(dif+amb*.9)+(sp+fr)*(1.-paint*.7))*ao;
      col*=mix(.42,1.,smoothstep(-1.02,-.45,P.y));
    }else{
      vec3 base=vec3(.74,.76,.78); float rough=.25; float ao=1.;
      if(part>2.5){
        float m=spokeMask(S.x,S.y); if(m<.5) discard;
        float q=S.y/rim;
        if(shell>.001){ base=vec3(.13,.135,.14); }
        else {
          float e=.012;
          float du=spokeMask(S.x+e/S.y,S.y)-spokeMask(S.x-e/S.y,S.y);
          n=normalize(n-T*du*.22);
        }
        float bolts=kind==0?5.:10.; float br=kind==0?.15:(kind==1?.33:.62); if(kind==2)bolts=16.;
        float ba=(fract(S.x/6.2831853*bolts+.5)-.5)*6.2831853/bolts*br; float bd=length(vec2(ba,q-br));
        float bs=kind==0?.024:.026;
        ao*=mix(.3,1.,smoothstep(bs,bs*1.35,bd)); ao=max(ao,step(bd,bs*.75)*.95);
        ao*=mix(.5,1.,smoothstep(0.,.012,abs(q-(kind==0?.095:kind==1?.22:.36))));
        if(kind>0){ ao*=mix(.5,1.,smoothstep(0.,.015,abs(q-(kind==1?.44:.78)))); base=vec3(.78,.79,.79); rough=.7; }
      }
      if(part>.9&&part<1.1){ ao=mix(.12,1.,smoothstep(-W*.55,-W*1.0,S.w)); }
      if(part>1.9&&part<2.1){ base=vec3(.34,.35,.36); rough=.6; ao=.42*(.85+.15*sin(S.y*420.)); if(S.y<rim*.42)ao*=.35; }
      if(kind==2&&part<1.1||kind==2&&part>2.5){ base=vec3(.98,.56,.02); rough=.85; }
      vec3 r=reflect(-V,n);
      vec3 e=mix(env(r),env(n)*.8,rough);
      col=base*e*ao+max(dot(n,key),0.)*base*.25*ao;
      if(shell>.001) col*=.55;
    }
    col=col*1.12; col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);
    o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.);
  }`;

  const GVS = `#version 300 es
  precision highp float; layout(location=0) in vec2 a; uniform mat4 vp; out vec2 q;
  void main(){ q=vec2(a.x*4.,mix(-5.,14.,a.y)); gl_Position=vp*vec4(q.x,-1.,q.y,1.); }`;
  const GFS = `#version 300 es
  precision highp float; in vec2 q; out vec4 o;
  uniform vec4 lines; uniform vec3 cols[4]; uniform float lw,z,W,start; uniform int kind; uniform vec2 offs;
  ${NOISE}
  void main(){
    float aa=fwidth(q.x)*.8; vec4 c=vec4(0.);
    float on=smoothstep(z-.01,z+.01,q.y)*(1.-smoothstep(start-.02,start,q.y));
    float mid=(offs.x+offs.y)*.5; float x=q.x-(q.x<mid?offs.x:offs.y);
    if(kind==0){ for(int i=0;i<4;i++){ float d=1.-smoothstep(lw*.5-aa,lw*.5+aa,abs(q.x-lines[i])); c=mix(c,vec4(cols[i],1.),d*on); } }
    else { float t=x/(W*.88); c=vec4(.02,.03,.04,1.)*(kind==2?.62:.5)*tread(2.7916-q.y,t,kind)*(1.-smoothstep(1.,1.03,abs(t)))*on; }
    vec2 e=max(abs(vec2(q.x-mid,q.y-z))-vec2(W*.62+(offs.y-offs.x)*.5,.10),0.);
    float sh=.80*exp(-dot(e,e)*60.)+.20*exp(-dot(e*vec2(1.,.75),e*vec2(1.,.75))*7.);
    vec4 s=vec4(vec3(.07,.09,.11),1.)*clamp(sh,0.,.9);
    o=s+c*(1.-s.a);
  }`;

  const prog = (v, f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); }
    return { p, u };
  };
  const main = prog(VS, FS), ground = prog(GVS, GFS);

  const spline = (pts, steps) => {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
      for (let k = 0; k < steps; k++) {
        const t = k / steps, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(j => .5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t2 + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t3)));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  };

  const lathe = (prof, seg, part, tAt, flip = 1) => {
    const m = prof.length, v = new Float32Array((seg + 1) * m * 7), idx = new Uint32Array(seg * (m - 1) * 6);
    let o = 0;
    for (let i = 0; i <= seg; i++) for (let j = 0; j < m; j++) {
      const a = prof[Math.max(0, j - 1)], b = prof[Math.min(m - 1, j + 1)];
      const dx = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dx, dr) || 1;
      v.set([i / seg * TAU, prof[j][0], prof[j][1], tAt(prof[j]), -dr / l * flip, dx / l * flip, part], o); o += 7;
    }
    o = 0;
    for (let i = 0; i < seg; i++) for (let j = 0; j < m - 1; j++) {
      const a = i * m + j, b = a + m; idx.set([a, b, a + 1, b, b + 1, a + 1], o); o += 6;
    }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    return { vao, n: idx.length };
  };

  const textTexture = code => {
    const c = document.createElement('canvas'); c.width = 4096; c.height = 384;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 4096, 384);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 2; i++) {
      g.font = 'italic 900 250px "Arial Black", Arial, sans-serif'; g.fillText('BAL TIRE', 620 + i * 2048, 200, 960);
      g.font = '700 150px Arial, sans-serif'; g.fillText(code, 1600 + i * 2048, 200, 800);
    }
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  };

  const built = {};
  const build = key => {
    if (built[key]) return built[key];
    const T = TYPES[key], { W, rim } = T, mid = rim + (1 - rim) * .5, sq = key === 'otr' ? .93 : .9;
    const half = [[-W * .80, rim], [-W * .95, rim + (1 - rim) * .2], [-W, mid], [-W * .985, rim + (1 - rim) * .74], [-W * sq, .962], [-W * .72, .990], [-W * .36, .998]];
    const prof = spline([...half, [0, 1], ...half.map(([x, r]) => [-x, r]).reverse()], key === "otr" ? 26 : 12);
    const parts = [lathe(prof, 1200, 0, p => p[1] < .93 ? Math.sign(p[0]) * 1.4 : p[0] / (W * .88))];
    // Wheel: lip, barrel, brake disc, face
    const lip = spline([[-W * .55, rim * .93], [-W * .74, rim * .935], [-W * .85, rim * .955], [-W * .89, rim * .985], [-W * .87, rim * 1.012], [-W * .80, rim * 1.012]], 8);
    parts.push(lathe(lip, 240, 1, () => 9, 1));
    parts.push(lathe([[-W * .6, rim * .93], [W * .8, rim * .93]], 160, 1, () => 9, -1));
    parts.push(lathe([[W * .1, 0.001], [W * .1, rim * .86]].reverse(), 160, 2, () => 9, -1));
    parts.push(lathe([[W * .78, 0.001], [W * .78, rim]].reverse(), 80, 2, () => 9, -1));
    const X = key === 'car' ? [-.66, -.63, -.52, -.55, -.66, -.72] : key === 'truck' ? [-.62, -.60, -.30, -.18, -.12, -.50] : [-.30, -.28, -.16, -.10, -.18, -.55];
    const face = spline([.001, .1, .28, .5, .78, .945].map((q, i) => [W * X[i], rim * q]).reverse(), 12);
    const f = lathe(face, 480, 3, () => 9, 1);
    return built[key] = { T, parts, face: f, tex: textTexture(T.code) };
  };

  const quad = gl.createVertexArray(); gl.bindVertexArray(quad);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[i * 4 + j] += a[k * 4 + j] * b[i * 4 + k]; return o; };
  const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a); return a.map(x => x / l); };

  let vw = 0, vh = 0, eye = [0, 0, 0], vp;
  const camera = () => {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    vw = r.width; vh = r.height; canvas.width = vw * d; canvas.height = vh * d;
    const narrow = vw < 600, az = narrow ? .80 : .86, dist = 9;
    eye = [-Math.sin(az) * dist, 2.15, Math.cos(az) * dist];
    const f = norm(sub([0, 0, 0], eye)), s = norm(cross(f, [0, 1, 0])), u = cross(s, f);
    const view = new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, eye), -dot(u, eye), dot(f, eye), 1]);
    // Tyre radius in CSS pixels and where its centre sits on the canvas.
    let R = narrow ? Math.min(vw * .40, 190) : Math.min(vh * .40, vw * .27, 400);
    const cx = narrow ? vw * .40 : Math.max(vw * .29, R * 1.02), cy = narrow ? vh - R * 1.32 : vh * .53;
    R *= current.T.size;
    const k = R * eye.reduce((q, x) => q + x * x, 0) ** .5, near = 1, far = 40;
    const proj = new Float32Array([2 * k / vw, 0, 0, 0, 0, 2 * k / vh, 0, 0, 1 - 2 * cx / vw, 2 * cy / vh - 1, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]);
    vp = mul(proj, view);
  };

  const css = getComputedStyle(document.documentElement);
  const rgb = n => { const h = css.getPropertyValue(n).trim().slice(1); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
  const srgb = ['--red', '--yellow', '--blue', '--green'].flatMap(rgb);
  const lin = srgb.map(x => x ** 2.2 * .42);

  let current = build('car'), z = 0, start = 14, raf = 0;
  const draw = () => {
    raf = 0;
    const { T, parts, face, tex } = current;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const L = [-.52, -.16, .2, .56].map(x => x * T.W), lw = T.W * .15;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(ground.p); let u = ground.u;
    gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform4fv(u.lines, L); gl.uniform3fv(u.cols, srgb);
    gl.uniform1f(u.lw, lw); gl.uniform1f(u.z, z); gl.uniform1f(u.W, T.W); gl.uniform1f(u.start, start); gl.uniform1i(u.kind, T.id); gl.uniform2fv(u.offs, T.offs);
    gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    gl.useProgram(main.p); u = main.u;
    gl.uniformMatrix4fv(u.vp, false, vp); gl.uniform3fv(u.eye, eye); gl.uniform4fv(u.lines, L); gl.uniform3fv(u.cols, lin);
    gl.uniform1f(u.lw, lw); gl.uniform1f(u.z, z); gl.uniform1f(u.spin, z + .35); gl.uniform1f(u.rim, T.rim); gl.uniform1f(u.W, T.W);
    gl.uniform1f(u.depth, [.016, .024, .07][T.id]); gl.uniform1f(u.spokes, T.spokes); gl.uniform1i(u.kind, T.id);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.txt, 0);
    gl.uniform1f(u.shell, 0);
    for (const off of new Set(T.offs)) {
    gl.uniform1f(u.off, off); gl.uniform1f(u.shell, 0);
    for (const p of [...parts, face]) { gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_INT, 0); }
    if (T.id < 2) { gl.bindVertexArray(face.vao); for (let i = 1; i <= 12; i++) { gl.uniform1f(u.shell, i * .008); gl.drawElements(gl.TRIANGLES, face.n, gl.UNSIGNED_INT, 0); } }
    }
  };
  const paint = () => { raf ||= requestAnimationFrame(draw); };

  // Position = where the entrance left it, plus the page scroll, plus any drag.
  let base = 0, drag = 0, job = 0;
  const place = () => { z = Math.max(-4, Math.min(3, base + drag - Math.min(scrollY, innerHeight) / innerHeight * (vw < 600 ? .7 : 1.6))); paint(); };
  const roll = (from, to, ms, ease, done) => {
    cancelAnimationFrame(job); const t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / ms); base = from + (to - from) * ease(k); place(); if (k < 1) job = requestAnimationFrame(step); else done && done(); };
    job = requestAnimationFrame(step);
  };
  const out = k => 1 - (1 - k) ** 3, inn = k => k * k;

  // site.js calls this when another vehicle is chosen.
  window.showTire = key => {
    const set = at => { current = build(key); camera(); base = at; };
    drag = 0;
    if (calm) { set(0); place(); return; }
    roll(base, -4, 300, inn, () => { set(3); roll(3, 0, 1000, out); });
  };

  let grab = null;
  canvas.addEventListener('pointerdown', e => { grab = { x: e.clientX, d: drag }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
  canvas.addEventListener('pointermove', e => { if (grab) { drag = Math.max(-2.5, Math.min(2.2, grab.d + (e.clientX - grab.x) / 260)); place(); } });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { grab = null; canvas.classList.remove('held'); });

  addEventListener('scroll', () => { if (!calm && scrollY < innerHeight * 1.2) place(); }, { passive: true });
  new ResizeObserver(() => { camera(); draw(); }).observe(canvas);
  camera();
  if (calm || document.hidden) place(); else { base = 3; place(); roll(3, 0, 1500, out); }
  hero.classList.add('gl');
})();

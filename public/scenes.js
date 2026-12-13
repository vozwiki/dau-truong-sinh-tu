function drawScenicBackground(ctx, theme, w, h) {
  const palettes = {
    summit: ['#081b38', '#3c6b93', '#172e55', '#203e65', '#a1c8e1', '#b6e3ff'],
    temple: ['#1b162c', '#744448', '#382842', '#281d34', '#af765c', '#ffcd85'],
    desert: ['#27172d', '#a45948', '#593242', '#422534', '#ed9a69', '#ffd3a1'],
    nebula: ['#090e2b', '#4e2863', '#202048', '#18142e', '#ac6bcb', '#bff3ff']
  };
  const [sky, horizon, far, near, accent, light] = palettes[theme];
  let seed = theme.length * 8461;
  function rnd() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function box(color, x, y, width, height) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x*w), Math.round(y*h), Math.ceil(width*w), Math.ceil(height*h));
  }
  function poly(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x,y], index) => index ? ctx.lineTo(x*w,y*h) : ctx.moveTo(x*w,y*h));
    ctx.fill();
  }
  function disk(color, x, y, radius) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x*w,y*h,radius*w,0,Math.PI*2);
    ctx.fill();
  }

  const gradient = ctx.createLinearGradient(0, 0, 0, h * .82);
  gradient.addColorStop(0, sky);
  gradient.addColorStop(.55, horizon);
  gradient.addColorStop(1, near);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < (theme === 'nebula' ? 130 : 35); i++) {
    box(i % 7 ? accent : light, rnd(), rnd() * .29, .002 + rnd() * .003, .002);
  }
  disk(light, .74, .205, theme === 'desert' ? .12 : .065);
  if (theme === 'nebula') {
    disk(accent, .74, .205, .057);
    ctx.strokeStyle = light;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w*.74,h*.205,w*.14,w*.023,-.23,0,Math.PI*2);
    ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const y = .27 + i * .025;
      box(i % 2 ? accent : far, 0, y, 1, .004);
    }
  } else {
    for (let i = -1; i < 7; i++) {
      const x = i * .19;
      const peak = .26 + rnd() * .14;
      poly(far, [[x-.13,.56],[x+.09,peak],[x+.28,.54],[x+.36,.65],[x-.13,.65]]);
      if (theme === 'summit') poly(light, [[x+.045,peak+.055],[x+.09,peak],[x+.143,peak+.07],[x+.10,peak+.057],[x+.082,peak+.07]]);
    }
  }
  if (theme === 'temple') {
    for (const x of [.08,.83]) {
      for (let level = 0; level < 3; level++) {
        const y = .31 + level * .049, spread = .036 + level * .01;
        box(near,x+.011,y,.065,.052);
        poly(near, [[x-spread,y+.01],[x+.044,y-.023],[x+.088+spread,y+.01]]);
        box(accent,x-.014,y+.011,.112,.003);
        box(light,x+.039,y+.022,.013,.014);
      }
    }
  } else if (theme === 'desert') {
    poly(near, [[0,.415],[.19,.385],[.27,.405],[.31,.505],[.61,.51],[.78,.39],[1,.425],[1,.66],[0,.66]]);
    for (let i = 0; i < 15; i++) {
      const x = rnd();
      box(accent, x, .61 + rnd() * .055, .018 + rnd() * .035, .003);
    }
  } else if (theme === 'summit') {
    for (let i = 0; i < 28; i++) {
      const x = rnd(), y = .39 + rnd()*.19, height = .027 + rnd()*.052;
      poly(near, [[x-.019,y],[x,y-height],[x+.018,y]]);
    }
  } else {
    for (let i = 0; i < 11; i++) {
      const x = i*.095, height = .024 + rnd()*.09;
      box(near,x,.45-height,.065,height+.075);
      box(accent,x+.011,.456-height,.032,.004);
    }
  }

  const ground = ctx.createLinearGradient(0, h*.48, 0, h);
  ground.addColorStop(0, near);
  ground.addColorStop(1, '#080b19');
  ctx.fillStyle = ground;
  ctx.fillRect(0, h*.48, w, h*.52);
  for (let i = 0; i < 34; i++) {
    const x = rnd(), y = .63 + rnd()*.2;
    box(far, x, y, .014+rnd()*.12, .003+rnd()*.004);
  }
}

const platformThemes = {
  summit: {top: '#b7e1ef', middle: '#5391af', edge: '#ccf7ff', side: '#294863', marks: '#e5fcff'},
  temple: {top: '#94505a', middle: '#432d3c', edge: '#ffc576', side: '#362336', marks: '#ebae6e'},
  desert: {top: '#db995f', middle: '#804531', edge: '#ffd297', side: '#4a2930', marks: '#f3c788'},
  nebula: {top: '#514481', middle: '#242444', edge: '#b58fff', side: '#18182d', marks: '#9eeeff'}
};

function drawMapPlatform(ctx, ring, theme) {
  const {cx, cy, rx, ry} = ring;
  const p = platformThemes[theme];
  if (rx <= 0 || ry <= 0) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  function oval(x, y, width, height) {
    ctx.beginPath();
    ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
  }
  function line(points) {
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }
  function polygon(points, fill) {
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  oval(0, .94, 1.05, .44);
  ctx.fillStyle = '#090c186b';
  ctx.fill();
  oval(0, .22, 1, 1);
  ctx.fillStyle = p.side;
  ctx.fill();
  ctx.lineWidth = .024;
  ctx.strokeStyle = p.edge;
  ctx.stroke();
  oval(0, 0, 1, 1);
  const surface = ctx.createLinearGradient(0, -1, 0, 1);
  surface.addColorStop(0, p.top);
  surface.addColorStop(1, p.middle);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = p.marks;
  ctx.globalAlpha = .52;
  ctx.lineWidth = .012;

  if (theme === 'summit') {
    polygon([[-.95,.1],[-.37,-.41],[.08,-.36],[.31,-.7],[.97,-.88],[.5,.06],[-.1,.5]], '#b3e9f6');
    polygon([[-.8,.43],[-.21,.18],[.23,.43],[.8,.58],[.28,.96],[-.68,.9]], '#4582a2');
    line([[-.97,.35],[-.52,.17],[-.3,-.21],[-.04,-.15],[.22,-.8],[.64,-.85]]);
    line([[-.54,.99],[-.36,.65],[-.08,.38],[.44,.37],[.56,.11],[1,-.02]]);
    line([[.9,.82],[.58,.56],[.44,.37]]);
  } else if (theme === 'temple') {
    for (let y = -.88, row = 0; y < 1; y += .23, row++) {
      line([[-1, y],[1, y]]);
      for (let x = -1 + (row % 2) * .16; x <= 1; x += .32) line([[x,y],[x,y+.23]]);
    }
    oval(0, 0, .29, .48);
    ctx.fillStyle = p.side;
    ctx.fill();
    ctx.stroke();
    polygon([[0,-.36],[.19,0],[0,.36],[-.19,0]], p.marks);
    polygon([[0,-.22],[.11,0],[0,.22],[-.11,0]], p.top);
  } else if (theme === 'desert') {
    for (let x = -1; x < 1; x += .25) {
      line([[x,-1],[x+.14,-.45],[x,.08],[x+.14,.62],[x,1]]);
    }
    for (const y of [-.64,-.32,0,.32,.64]) line([[-1,y],[1,y]]);
    oval(0, 0, .25, .39);
    ctx.stroke();
    polygon([[-.16,.2],[0,-.28],[.16,.2]], p.marks);
  } else {
    for (const y of [-.68,-.35,.35,.68]) {
      line([[-1,y],[-.5,y],[-.37,y+.14],[.37,y+.14],[.5,y],[1,y]]);
    }
    polygon([[-.28,-.2],[0,-.45],[.28,-.2],[.28,.2],[0,.45],[-.28,.2]], p.side);
    oval(0, 0, .12, .21);
    ctx.stroke();
    line([[-.78,0],[-.33,0]]);
    line([[.33,0],[.78,0]]);
  }
  ctx.restore();

  oval(0, 0, .99, .985);
  ctx.lineWidth = .026;
  ctx.strokeStyle = p.edge;
  ctx.stroke();
  oval(0, 0, .92, .88);
  ctx.lineWidth = .009;
  ctx.globalAlpha = .72;
  ctx.stroke();
  ctx.restore();
}

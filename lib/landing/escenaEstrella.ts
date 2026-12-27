import * as THREE from 'three';
import { CENTRO, ESCALA, PIEZAS } from './estrella';

export type ModoEscena = 'hero' | 'reserva';

interface Opciones {
  canvas: HTMLCanvasElement;
  modo: ModoEscena;
  /** `prefers-reduced-motion`: sin giro continuo ni partículas en movimiento. */
  reducido: boolean;
}

interface Pieza {
  grupo: THREE.Group;
  material: THREE.MeshPhysicalMaterial;
  color: THREE.Color;
  base: THREE.Vector3;
  afuera: THREE.Vector3;
  giro: THREE.Vector3;
  pos: THREE.Vector3;
  velPos: THREE.Vector3;
  rot: THREE.Vector3;
  velRot: THREE.Vector3;
  /** 0 = apagada y suelta, 1 = en su lugar. Solo cambia en modo reserva. */
  encendido: number;
  destello: number;
  demora: number;
}

const APAGADO = new THREE.Color('#2b2730');
const FOV = 30;
const DISTANCIA = 7.6;

const limitar = (v: number) => Math.min(1, Math.max(0, v));
const suave = (t: number) => t * t * (3 - 2 * t);
const acercar = (a: number, b: number, lambda: number, dt: number) => a + (b - a) * (1 - Math.exp(-lambda * dt));

/** Destino de cada pieza al separarse, en fracciones de media pantalla: [x, y, z, escala]. */
const DESTINOS: readonly (readonly [number, number, number, number])[] = [
  [0.12, 0.92, 0.4, 1.25],
  [0.86, 0.42, 1.1, 1.35],
  [0.62, -0.8, 0.2, 1.3],
  [-0.66, -0.74, 1.0, 1.4],
  [-0.84, 0.5, 0.1, 1.2],
];

/** Estudio de luz hecho por código: paneles que se reflejan en el laqueado de las piezas. */
function estudio(renderer: THREE.WebGLRenderer) {
  const sala = new THREE.Scene();
  const panel = (color: string, fuerza: number, ancho: number, alto: number, pos: [number, number, number]) => {
    const malla = new THREE.Mesh(
      new THREE.PlaneGeometry(ancho, alto),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(fuerza), side: THREE.DoubleSide }),
    );
    malla.position.set(...pos);
    malla.lookAt(0, 0, 0);
    sala.add(malla);
  };
  sala.background = new THREE.Color('#0b0910');
  panel('#ffffff', 9, 7, 1.6, [0, 6, 2.5]);
  panel('#ffffff', 5, 1.1, 7, [-6, 1, 3]);
  panel('#ff4db4', 6, 1.4, 6, [6, 0, 1.5]);
  panel('#38c4ff', 5, 5, 1.2, [1, -5.5, 2]);
  panel('#ffffff', 2.2, 4, 4, [1.5, 1.5, 8]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const objetivo = pmrem.fromScene(sala, 0.035);
  pmrem.dispose();
  sala.traverse((o) => {
    const malla = o as THREE.Mesh;
    malla.geometry?.dispose();
    (malla.material as THREE.Material | undefined)?.dispose();
  });
  return objetivo;
}

/** Contorno de estrella de cinco puntas alrededor del logo, como el letrero de neón de la entrada. */
function contorno(radio: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const angulo = Math.PI / 2 - (i * Math.PI) / 5;
    const r = i % 2 === 0 ? radio : radio * 0.47;
    return new THREE.Vector2(Math.cos(angulo) * r, Math.sin(angulo) * r);
  });
}

function neon() {
  const grupo = new THREE.Group();
  const puntos = contorno(1.52);
  const tubo = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe3f4').multiplyScalar(1.5), transparent: true });
  const vertical = new THREE.Vector3(0, 1, 0);
  puntos.forEach((a, i) => {
    const b = puntos[(i + 1) % puntos.length];
    const desde = new THREE.Vector3(a.x, a.y, 0);
    const hacia = new THREE.Vector3(b.x, b.y, 0);
    const lado = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, desde.distanceTo(hacia), 10, 1, true), tubo);
    lado.position.copy(desde).lerp(hacia, 0.5);
    lado.quaternion.setFromUnitVectors(vertical, hacia.clone().sub(desde).normalize());
    const codo = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), tubo);
    codo.position.copy(desde);
    grupo.add(lado, codo);
  });

  // El resplandor es una textura dibujada una vez: da el mismo efecto que un bloom y no cuesta nada por cuadro.
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 1024;
  const ctx = lienzo.getContext('2d')!;
  const aLienzo = (p: THREE.Vector2) => [512 + (p.x / 2.2) * 512, 512 - (p.y / 2.2) * 512] as const;
  ctx.lineJoin = 'round';
  // La figura se dibuja fuera del lienzo y solo cae dentro su sombra difusa (`ctx.filter` no existe en Safari).
  const fuera = 3000;
  ctx.shadowOffsetX = fuera;
  for (const [grosor, desenfoque, alfa] of [[10, 26, 0.6], [22, 70, 0.45], [40, 130, 0.35]]) {
    ctx.beginPath();
    puntos.forEach((p, i) => {
      const [x, y] = aLienzo(p);
      if (i) ctx.lineTo(x - fuera, y);
      else ctx.moveTo(x - fuera, y);
    });
    ctx.closePath();
    ctx.shadowColor = `rgba(236, 0, 140, ${alfa})`;
    ctx.shadowBlur = desenfoque;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = grosor;
    ctx.stroke();
  }
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  const halo = new THREE.MeshBasicMaterial({
    map: textura,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plano = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), halo);
  plano.position.z = -0.02;
  grupo.add(plano);
  return {
    grupo,
    opacidad(v: number) {
      grupo.visible = v > 0.004;
      tubo.opacity = v;
      halo.opacity = v;
    },
    liberar: () => textura.dispose(),
  };
}

function polvo(cantidad: number) {
  const posiciones = new Float32Array(cantidad * 3);
  const colores = new Float32Array(cantidad * 3);
  const paleta = PIEZAS.map((p) => new THREE.Color(p.color));
  for (let i = 0; i < cantidad; i++) {
    posiciones.set([(Math.random() - 0.5) * 11, (Math.random() - 0.5) * 7, -3 + Math.random() * 5], i * 3);
    paleta[i % paleta.length].toArray(colores, i * 3);
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.BufferAttribute(posiciones, 3));
  geometria.setAttribute('color', new THREE.BufferAttribute(colores, 3));
  const material = new THREE.PointsMaterial({
    size: 0.022,
    vertexColors: true,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geometria, material);
}

/**
 * La estrella de Atrevida en 3D.
 *  - hero: entra pieza por pieza, reacciona al cursor, gira al arrastrarla y se separa con el scroll.
 *  - reserva: cada paso completado encaja una pieza; con las cinco se enciende el neón.
 */
export class EscenaEstrella {
  /** Solo hero: 0 armada, 1 separada por toda la pantalla. */
  separacion = 0;
  private renderer: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40);
  private estrella = new THREE.Group();
  private piezas: Pieza[];
  private neon = neon();
  private polvo: THREE.Points;
  private ambiente: THREE.WebGLRenderTarget;
  private luzNeon = 0;
  private tiempo = 0;
  private lento = 0;
  private dpr: number;
  private mitad = new THREE.Vector2(1, 1);
  private puntero = new THREE.Vector2(9, 9);
  private punteroSuave = new THREE.Vector2();
  private hayPuntero = false;
  private giro = { angulo: 0, velocidad: 0, arrastrando: false };
  private puestas = [false, false, false, false, false];
  private rayo = new THREE.Raycaster();
  private plano = new THREE.Plane();
  private toque = new THREE.Vector3();
  private aux = new THREE.Vector3();

  constructor(private o: Opciones) {
    const chico = window.innerWidth < 768;
    this.renderer = new THREE.WebGLRenderer({
      canvas: o.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.dpr = chico ? 1.5 : 1.75;
    this.ambiente = estudio(this.renderer);
    this.escena.environment = this.ambiente.texture;

    const llave = new THREE.DirectionalLight('#ffffff', 1.6);
    llave.position.set(-2, 4, 5);
    this.escena.add(llave, new THREE.AmbientLight('#ffffff', 0.35));

    this.piezas = PIEZAS.map((p, i) => this.crearPieza(p, i));
    this.neon.grupo.position.z = -0.3;
    this.estrella.add(this.neon.grupo);
    this.escena.add(this.estrella);
    this.polvo = polvo(o.modo === 'hero' ? (chico ? 120 : 260) : 60);
    this.escena.add(this.polvo);
    this.neon.opacidad(0);
    this.camara.position.z = DISTANCIA;
    this.ajustar();
  }

  private crearPieza(datos: (typeof PIEZAS)[number], i: number): Pieza {
    const puntos = datos.puntos.map(([x, y]) => new THREE.Vector2((x - CENTRO[0]) / ESCALA, (CENTRO[1] - y) / ESCALA));
    const centro = puntos.reduce((a, p) => a.add(p), new THREE.Vector2()).divideScalar(puntos.length);
    const forma = new THREE.Shape(puntos.map((p) => p.clone().sub(centro)));
    const geometria = new THREE.ExtrudeGeometry(forma, {
      depth: 0.2,
      bevelEnabled: true,
      bevelSize: 0.026,
      bevelOffset: -0.026,
      bevelThickness: 0.034,
      bevelSegments: this.dpr < 1.6 ? 3 : 5,
    });
    geometria.translate(0, 0, -0.1);
    const color = new THREE.Color(datos.color);
    const material = new THREE.MeshPhysicalMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.14,
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.9,
    });
    const grupo = new THREE.Group();
    grupo.add(new THREE.Mesh(geometria, material));
    this.estrella.add(grupo);
    const base = new THREE.Vector3(centro.x, centro.y, 0);
    const afuera = base.clone().normalize();
    const lejos = this.o.reducido ? 0 : 1;
    return {
      grupo,
      material,
      color,
      base,
      afuera,
      giro: new THREE.Vector3(0.9 - i * 0.35, i % 2 ? 1.3 : -1.1, 0.5 - i * 0.22),
      pos: base.clone().addScaledVector(afuera, 5 * lejos).setZ((2 + i * 0.6) * lejos),
      velPos: new THREE.Vector3(),
      rot: new THREE.Vector3(2.4, i % 2 ? 3 : -3, 1.2).multiplyScalar(lejos),
      velRot: new THREE.Vector3(),
      encendido: this.o.modo === 'hero' ? 1 : 0,
      destello: 0,
      demora: this.o.reducido ? 0 : 0.15 + i * 0.11,
    };
  }

  ajustar() {
    const { clientWidth: ancho, clientHeight: alto } = this.o.canvas;
    if (!ancho || !alto) return;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.dpr));
    this.renderer.setSize(ancho, alto, false);
    this.camara.aspect = ancho / alto;
    this.camara.updateProjectionMatrix();
    this.mitad.y = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * DISTANCIA;
    this.mitad.x = this.mitad.y * this.camara.aspect;
  }

  /** Posición del cursor en coordenadas de recorte (-1 a 1). */
  mover(x: number, y: number, activo: boolean) {
    this.hayPuntero = activo;
    if (activo) this.puntero.set(x, y);
  }

  arrastrar(dx: number) {
    this.giro.arrastrando = true;
    this.giro.angulo += dx;
    this.giro.velocidad = dx * 60;
  }

  soltar() {
    this.giro.arrastrando = false;
  }

  /** Empuja todas las piezas hacia afuera; los resortes las devuelven. */
  pulso(fuerza = 1) {
    for (const p of this.piezas) {
      p.velPos.addScaledVector(p.afuera, 5.5 * fuerza);
      p.velPos.z += 3 * fuerza;
      p.velRot.addScaledVector(p.giro, 7 * fuerza);
    }
  }

  /** Modo reserva: qué piezas ya están en su lugar. */
  colocar(puestas: readonly boolean[]) {
    let nuevas = false;
    puestas.forEach((v, i) => {
      if (v && !this.puestas[i]) {
        this.piezas[i].destello = 1;
        nuevas = true;
      }
      this.puestas[i] = v;
    });
    if (nuevas && this.puestas.every(Boolean) && !this.o.reducido) this.giro.velocidad = 11;
  }

  cuadro(dtReal: number) {
    const dt = Math.min(dtReal, 1 / 24);
    this.tiempo += dt;
    // Si el equipo no llega a los cuadros, baja la resolución antes que la fluidez.
    this.lento = this.lento * 0.97 + (dtReal > 0.026 && dtReal < 0.25 ? 0.03 : 0);
    if (this.lento > 0.6 && this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.25);
      this.lento = 0;
      this.ajustar();
    }
    this.moverGrupo(dt);
    this.moverPiezas(dt);
    this.moverLuz(dt);
    if (!this.o.reducido) {
      this.polvo.rotation.y = this.tiempo * 0.02 + this.punteroSuave.x * 0.05;
      this.polvo.position.y = this.separacion * 1.1;
    }
    this.renderer.render(this.escena, this.camara);
  }

  private moverGrupo(dt: number) {
    const { giro, estrella, mitad, o } = this;
    const quieto = o.reducido;
    this.punteroSuave.x = acercar(this.punteroSuave.x, this.hayPuntero ? this.puntero.x : 0, 4, dt);
    this.punteroSuave.y = acercar(this.punteroSuave.y, this.hayPuntero ? this.puntero.y : 0, 4, dt);
    if (!giro.arrastrando) {
      giro.velocidad *= Math.exp(-1.7 * dt);
      giro.angulo += giro.velocidad * dt;
      // Al perder impulso vuelve a mostrar el frente por el camino más corto.
      const vuelta = Math.PI * 2;
      const frente = Math.round(giro.angulo / vuelta) * vuelta;
      giro.angulo = acercar(giro.angulo, frente, 2.2 * (1 - limitar(Math.abs(giro.velocidad) / 3)), dt);
    }
    const abierta = suave(this.separacion);
    const vaiven = quieto ? 0 : Math.sin(this.tiempo * 0.55) * 0.3;
    estrella.rotation.y = (giro.angulo + vaiven + this.punteroSuave.x * 0.35) * (1 - abierta) + this.punteroSuave.x * 0.08 * abierta;
    estrella.rotation.x = (quieto ? 0 : Math.sin(this.tiempo * 0.4) * 0.08) - this.punteroSuave.y * 0.22 * (1 - abierta * 0.7);

    if (o.modo === 'reserva') {
      estrella.scale.setScalar(Math.min(mitad.x, mitad.y) / 1.72);
      return;
    }
    const vertical = mitad.x < mitad.y;
    const escala = vertical ? Math.min(mitad.x / 1.62, mitad.y / 2.5) : mitad.y / 2.15;
    estrella.scale.setScalar(THREE.MathUtils.lerp(escala, 1, abierta));
    estrella.position.x = THREE.MathUtils.lerp(vertical ? 0 : mitad.x * 0.4, 0, abierta);
    estrella.position.y = THREE.MathUtils.lerp(vertical ? mitad.y * 0.3 : mitad.y * 0.12, 0, abierta);
  }

  private tocarPlano() {
    if (!this.hayPuntero || this.separacion > 0.6) return false;
    this.estrella.updateMatrixWorld();
    this.plano.setFromNormalAndCoplanarPoint(
      this.aux.set(0, 0, 1).transformDirection(this.estrella.matrixWorld),
      this.estrella.position,
    );
    this.rayo.setFromCamera(this.puntero, this.camara);
    if (!this.rayo.ray.intersectPlane(this.plano, this.toque)) return false;
    this.estrella.worldToLocal(this.toque);
    return true;
  }

  private moverPiezas(dt: number) {
    const { o, mitad } = this;
    const abierta = suave(limitar(this.separacion));
    const toca = this.tocarPlano();
    this.piezas.forEach((p, i) => {
      if (this.tiempo < p.demora) {
        p.grupo.visible = false;
        return;
      }
      p.grupo.visible = true;
      const meta = this.aux.copy(p.base);
      let mx = 0;
      let my = 0;
      let mz = 0;
      let escala = 1;
      if (o.modo === 'hero') {
        const [dx, dy, dz, de] = DESTINOS[i];
        const flota = o.reducido ? 0 : Math.sin(this.tiempo * 0.7 + i * 1.7) * 0.07 * abierta;
        meta.x = THREE.MathUtils.lerp(p.base.x, dx * mitad.x, abierta);
        meta.y = THREE.MathUtils.lerp(p.base.y, dy * mitad.y, abierta) + flota;
        meta.z = dz * abierta;
        mx = p.giro.x * abierta;
        my = p.giro.y * abierta;
        mz = p.giro.z * abierta + flota;
        const estrecha = mitad.x < mitad.y ? 0.62 : 1;
        escala = THREE.MathUtils.lerp(1, de * estrecha, abierta);
        if (toca) {
          const cerca = limitar(1 - Math.hypot(this.toque.x - p.base.x, this.toque.y - p.base.y) / 0.95);
          const fuerza = suave(cerca) * (1 - abierta);
          meta.addScaledVector(p.afuera, 0.26 * fuerza);
          meta.z += 0.42 * fuerza;
          mx += (this.toque.y - p.base.y) * 0.9 * fuerza;
          my -= (this.toque.x - p.base.x) * 0.9 * fuerza;
        }
      } else {
        p.encendido = acercar(p.encendido, this.puestas[i] ? 1 : 0, 6, dt);
        const suelta = 1 - p.encendido;
        const flota = o.reducido ? 0 : Math.sin(this.tiempo * 0.9 + i * 1.3) * 0.05;
        meta.addScaledVector(p.afuera, (0.3 + flota) * suelta);
        mx = p.giro.x * 0.45 * suelta;
        my = p.giro.y * 0.4 * suelta;
        p.material.color.lerpColors(APAGADO, p.color, p.encendido);
        p.destello = acercar(p.destello, 0, 2.6, dt);
        p.material.emissiveIntensity = 0.14 * p.encendido + p.destello * 1.4;
      }
      if (o.reducido) {
        p.pos.copy(meta);
        p.rot.set(mx, my, mz);
      } else {
        const rigidez = 46;
        const freno = 8.5;
        p.velPos.x += ((meta.x - p.pos.x) * rigidez - p.velPos.x * freno) * dt;
        p.velPos.y += ((meta.y - p.pos.y) * rigidez - p.velPos.y * freno) * dt;
        p.velPos.z += ((meta.z - p.pos.z) * rigidez - p.velPos.z * freno) * dt;
        p.velRot.x += ((mx - p.rot.x) * rigidez - p.velRot.x * freno) * dt;
        p.velRot.y += ((my - p.rot.y) * rigidez - p.velRot.y * freno) * dt;
        p.velRot.z += ((mz - p.rot.z) * rigidez - p.velRot.z * freno) * dt;
        p.pos.addScaledVector(p.velPos, dt);
        p.rot.addScaledVector(p.velRot, dt);
      }
      p.grupo.position.copy(p.pos);
      p.grupo.rotation.set(p.rot.x, p.rot.y, p.rot.z);
      p.grupo.scale.setScalar(escala);
    });
  }

  private moverLuz(dt: number) {
    const armada = this.o.modo === 'hero' ? this.tiempo > (this.o.reducido ? 0 : 1.25) : this.puestas.every(Boolean);
    this.luzNeon = acercar(this.luzNeon, armada ? 1 : 0, 3.2, dt);
    // Parpadeo corto de tubo de neón al encender.
    const parpadeo = !this.o.reducido && this.luzNeon > 0.08 && this.luzNeon < 0.7 ? (Math.sin(this.tiempo * 70) > -0.2 ? 1 : 0.25) : 1;
    this.neon.opacidad(this.luzNeon * parpadeo * (1 - limitar(this.separacion * 2.6)));
    this.neon.grupo.scale.setScalar(1 + this.separacion * 0.9);
  }

  liberar() {
    this.escena.traverse((objeto) => {
      const malla = objeto as THREE.Mesh;
      malla.geometry?.dispose();
      for (const m of [malla.material].flat()) m?.dispose();
    });
    this.neon.liberar();
    this.ambiente.dispose();
    this.renderer.dispose();
  }
}

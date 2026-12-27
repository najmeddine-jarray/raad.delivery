import { DOCUMENT } from '@angular/common';
import {
  Component, ElementRef, HostListener, NgZone, OnDestroy, ViewChild, ViewEncapsulation, afterNextRender, inject, signal,
} from '@angular/core';

interface Service { name: string; desc: string; img: string; fast?: boolean }
interface Pin { x: number; y: number; label: string; img?: string }

const WA = 'https://wa.me/21628232912';
const DETAILS = '\nنبعثلكم العنوان وتفاصيل الطلب (صورة / صوتية / كتابة) ⬇️';

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  encapsulation: ViewEncapsulation.None, // الأنماط عامة: كل التصميم داخل مجلد app
})
export class AppComponent implements OnDestroy {
  private readonly doc = inject(DOCUMENT);
  private readonly zone = inject(NgZone);

  /** ضع روابطك هنا: تظهر الأيقونة تلقائياً عندما يكون الرابط غير فارغ */
  readonly links: Record<string, string> = {
    app: 'https://30min.tn/d/CFDXVF',
    instagram: '',
    facebook: '',
    tiktok: 'https://www.tiktok.com/@raad.delivery',
  };

  readonly info: [string, string][] = [
    ['أوقات العمل', '24/7 — كل يوم، ليلًا ونهارًا'],
    ['منطقة التوصيل', 'القيروان'],
    ['الأسعار', 'تتحدد حسب المسافة ونوع الخدمة — اسأل على واتساب'],
  ];

  readonly services: Service[] = [
    {
      name: 'فاست فود',
      desc: 'ماكلة من أي مطعم',
      img: 'img/taco.webp',
      fast: true,
    },
    { name: 'نقل الطرود', desc: 'نوصّلو امانتك وين تحب', img: 'img/box.webp' },
    { name: 'قضية لدار', desc: 'مشتريات من السوق', img: 'img/chef.webp' },
    {
      name: 'خلاص الفواتير',
      desc: 'ماء، كهرباء، أنترنت',
      img: 'img/bill.webp',
    },
    { name: 'أدوية', desc: 'دواك يجيك لباب الدار', img: 'img/pharmacy.webp' },
  ];

  /** كلمات الشريط المتحرك: تتكرر مرتين ليدور بلا انقطاع */
  readonly ticker = [...this.services.map((s) => s.name), '24/7', 'القيروان'];
  readonly tickerLoop = [...this.ticker, ...this.ticker];

  readonly waDock =
    WA + '?text=' + encodeURIComponent('السلام، نحب نطلب من رعد');
  readonly waInfo =
    WA + '?text=' + encodeURIComponent('السلام، نحب نسأل على رعد للتوصيل');
  readonly waFast = this.waLink('فاست فود');
  readonly code30 = 'CFDXVF';

  // حالة الواجهة
  readonly infoOpen = signal(false);
  readonly pickOpen = signal(false);
  readonly flipped = signal(false);
  readonly copied = signal(false);
  readonly canInstall = signal(false);
  readonly iosHint = signal(false);
  readonly introVisible = signal(false);
  readonly shown = signal(1);
  readonly pins = signal<Pin[]>([]);
  readonly chip = signal('✓ طلبك تسجّل');

  private readonly calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  private installEvent: any = null;
  private opener: HTMLElement | null = null;
  private flipTimer: any;
  private rvDone = false;

  @ViewChild('intro') private introEl?: ElementRef<HTMLElement>;
  @ViewChild('pbg') private routeBg?: ElementRef<SVGPathElement>;
  @ViewChild('pfg') private routeFg?: ElementRef<SVGPathElement>;
  @ViewChild('rider') private riderEl?: ElementRef<HTMLElement>;
  @ViewChild('stamp') private stampEl?: ElementRef<HTMLElement>;
  @ViewChild('iclose') private infoClose?: ElementRef<HTMLElement>;
  @ViewChild('pclose') private pickClose?: ElementRef<HTMLElement>;

  constructor() {
    const seen = this.safe(() => sessionStorage.getItem('raad_seen'));
    if (this.calm || seen) {
      this.go();
    } else {
      this.introVisible.set(true);
      this.buildPins();
    }
    const standalone =
      matchMedia('(display-mode: standalone)').matches ||
      (navigator as any).standalone;
    if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone)
      this.iosHint.set(true);

    afterNextRender(() => {
      if (this.introVisible()) this.zone.run(() => this.runIntro());
      // afterNextRender يعمل خارج Angular، لذلك نعيد المؤقتات إلى داخله
      this.zone.run(() => {
        if (!this.calm)
          this.flipTimer = setTimeout(() => this.flip(false), 6500);
      });
    });
  }

  ngOnDestroy() {
    clearTimeout(this.flipTimer);
  }

  // ---------- روابط واتساب ----------
  waLink(service: string) {
    return (
      WA +
      '?text=' +
      encodeURIComponent(
        'السلام، نحب نطلب من رعد ⚡\nالخدمة: ' + service + DETAILS,
      )
    );
  }

  // ---------- النوافذ ----------
  openInfo() {
    this.opener = this.active();
    this.infoOpen.set(true);
    setTimeout(() => this.infoClose?.nativeElement.focus());
  }
  closeInfo() {
    this.infoOpen.set(false);
    this.opener?.focus();
  }
  openPick(el?: HTMLElement) {
    this.opener = el ?? this.active();
    this.pickOpen.set(true);
    setTimeout(() => this.pickClose?.nativeElement.focus());
  }
  closePick() {
    this.pickOpen.set(false);
    this.opener?.focus();
  }

  @HostListener('document:keydown.escape')
  onEsc() {
    if (this.infoOpen()) this.closeInfo();
    else if (this.pickOpen()) this.closePick();
  }

  async copyCode() {
    try {
      await navigator.clipboard.writeText(this.code30);
      this.copied.set(true);
    } catch {
      this.copied.set(true);
    }
    setTimeout(() => this.copied.set(false), 1800);
  }

  // ---------- تثبيت PWA ----------
  @HostListener('window:beforeinstallprompt', ['$event'])
  onBeforeInstall(e: Event) {
    e.preventDefault();
    this.installEvent = e;
    this.canInstall.set(true);
  }
  @HostListener('window:appinstalled')
  onInstalled() {
    this.canInstall.set(false);
    this.iosHint.set(false);
  }
  async install() {
    if (!this.installEvent) return;
    this.installEvent.prompt();
    try {
      await this.installEvent.userChoice;
    } catch {}
    this.installEvent = null;
    this.canInstall.set(false);
  }

  // ---------- قلب الصورة ----------
  flip(manual: boolean) {
    this.flipped.update((v) => !v);
    clearTimeout(this.flipTimer);
    this.flipTimer = setTimeout(() => this.flip(false), manual ? 5200 : 3600);
  }

  // ---------- ظهور العناصر ----------
  private go() {
    if (this.rvDone) return;
    this.rvDone = true;
    this.doc.body.classList.add('go');
  }

  // ---------- شاشة الدخول (الدراجة والمسار) ----------
  private points(): [number, number][] {
    const W = innerWidth,
      H = innerHeight;
    return [
      [0.14, 0.88],
      [0.84, 0.76],
      [0.18, 0.64],
      [0.84, 0.52],
      [0.18, 0.4],
      [0.82, 0.29],
      [0.5, 0.17],
    ].map(([x, y]) => [x * W, y * H]);
  }
  private seg(a: [number, number], b: [number, number]) {
    const k = (b[0] - a[0]) * 0.6;
    return ` C${a[0] + k} ${a[1]} ${b[0] - k} ${b[1]} ${b[0]} ${b[1]}`;
  }
  private buildPins() {
    const labels = ['رعد ⚡', ...this.services.map((s) => s.name), 'بيتك 🏠'];
    const imgs = [undefined, ...this.services.map((s) => s.img), undefined];
    this.pins.set(
      this.points().map(([x, y], i) => ({
        x,
        y,
        label: labels[i],
        img: imgs[i],
      })),
    );
  }

  private runIntro() {
    const P = this.points(),
      W = innerWidth,
      H = innerHeight;
    let d = 'M' + P[0][0] + ' ' + P[0][1];
    for (let i = 1; i < P.length; i++) d += this.seg(P[i - 1], P[i]);
    const bg = this.routeBg!.nativeElement,
      fg = this.routeFg!.nativeElement;
    bg.ownerSVGElement!.setAttribute('viewBox', `0 0 ${W} ${H}`);
    bg.setAttribute('d', d);
    fg.setAttribute('d', d);
    const L = fg.getTotalLength();
    fg.style.strokeDasharray = String(L);
    fg.style.strokeDashoffset = String(L);
    const m = this.doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    const lens = P.map((_, i) => {
      if (!i) return 0;
      let s = 'M' + P[0][0] + ' ' + P[0][1];
      for (let j = 1; j <= i; j++) s += this.seg(P[j - 1], P[j]);
      m.setAttribute('d', s);
      return m.getTotalLength();
    });
    this.safe(() => sessionStorage.setItem('raad_seen', '1'));

    const rider = this.riderEl!.nativeElement,
      intro = this.introEl!.nativeElement;
    const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;
    const DUR = 1900,
      T0 = 250;
    let t0 = 0,
      fin = false,
      stamped = false;

    const finish = () => {
      if (fin) return;
      fin = true;
      this.go();
      intro.style.pointerEvents = 'none';
      intro.animate(
        [{ transform: 'none' }, { transform: 'translateY(-100%)' }],
        { duration: 450, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' },
      ).onfinish = () => this.zone.run(() => this.introVisible.set(false));
    };
    intro.onclick = finish;
    this.doc.addEventListener('keydown', finish, { once: true });

    const step = (t: number) => {
      if (fin) return;
      if (!t0) t0 = t;
      const e = t - t0 - T0;
      if (e >= 0) {
        const p = ease(Math.min(1, e / DUR)),
          len = p * L;
        const pt = fg.getPointAtLength(len),
          n = fg.getPointAtLength(Math.min(L, len + 2));
        rider.style.transform = `translate(${pt.x}px,${pt.y}px) rotate(${n.x < pt.x ? -10 : 10}deg)`;
        fg.style.strokeDashoffset = String(L - len);
        let s = this.shown();
        while (s < lens.length && len >= lens[s] - 8) s++;
        if (s !== this.shown()) this.shown.set(s);
        if (e >= DUR && !stamped) {
          stamped = true;
          this.chip.set('✓ وصل!');
          this.stampEl!.nativeElement.animate(
            [
              { opacity: 0, transform: 'scale(3)' },
              { opacity: 1, transform: 'scale(1)' },
            ],
            {
              duration: 380,
              easing: 'cubic-bezier(.3,1.4,.5,1)',
              fill: 'forwards',
            },
          );
          return; // wait for the user's touch
        }
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private active() {
    return this.doc.activeElement as HTMLElement | null;
  }
  private safe<T>(fn: () => T): T | null {
    try {
      return fn();
    } catch {
      return null;
    }
  }
}

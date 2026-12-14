// Minimal type declarations for @kobalab/majiang-core v1.4.1 (MIT,
// pure-JS CommonJS, no bundled types). Only the surface mahjong.ts
// uses is declared. Tile strings: 'm1'..'m9','p1'..,'s1'..,'z1'..'z7'
// (z1-4 winds, z5-7 dragons), red fives are 'm0'/'p0'/'s0'. Meld
// (mianzi) strings carry a direction suffix: '-' kamicha, '=' toimen,
// '+' shimocha, e.g. 'm111-' pon, 'p345-' chi, 's5555' ankan,
// 'z111=1' kakan.
declare module '@kobalab/majiang-core' {
  const Majiang: {
    rule: typeof rule;
    Shoupai: typeof Shoupai;
    Shan: typeof Shan;
    He: typeof He;
    Game: typeof Game;
    Util: typeof Util;
  };
  export default Majiang;

  export type MajiangRule = Record<string, unknown>;

  export class Shoupai {
    constructor(qipai?: string[]);
    static fromString(paistr?: string): Shoupai;
    static valid_pai(p: string): string | undefined;
    static valid_mianzi(m: string): string | undefined;
    toString(): string;
    clone(): Shoupai;
    zimo(p: string, check?: boolean): Shoupai;
    dapai(p: string, check?: boolean): Shoupai;
    fulou(m: string, check?: boolean): Shoupai;
    gang(m: string, check?: boolean): Shoupai;
    readonly menqian: boolean;
    readonly lizhi: boolean;
    get_dapai(check?: boolean): string[] | null;
    get_chi_mianzi(p: string, check?: boolean): string[] | null;
    get_peng_mianzi(p: string): string[] | null;
    get_gang_mianzi(p?: string | null): string[] | null;
    // Internals read by the engine (tile counts per suit; index 0 is
    // the red-five count, index 5 includes reds).
    _bingpai: { _: number; m: number[]; p: number[]; s: number[]; z: number[] };
    _fulou: string[];
    _zimo: string | null;
    _lizhi: boolean;
  }

  export class Shan {
    constructor(rule: MajiangRule);
    static zhenbaopai(p: string): string;
    zimo(): string;
    gangzimo(): string;
    kaigang(): Shan;
    close(): Shan;
    readonly paishu: number;
    readonly baopai: string[];
    readonly fubaopai: string[] | null;
  }

  export class He {
    dapai(p: string): He;
    fulou(m: string): He;
    find(p: string): boolean | undefined;
    _pai: string[];
  }

  export interface HuleYaku {
    name: string;
    fanshu: number | string;
    baojia?: string;
  }

  export interface HuleResult {
    hupai: HuleYaku[] | null;
    fu?: number;
    fanshu?: number;
    damanguan?: number;
    defen: number;
    fenpei: number[];
  }

  export interface HuleParam {
    rule: MajiangRule;
    zhuangfeng: number;
    menfeng: number;
    hupai: {
      lizhi: number;
      yifa: boolean | number;
      qianggang: boolean;
      lingshang: boolean;
      haidi: number;
      tianhu: number;
    };
    baopai: string[];
    fubaopai: string[] | null;
    jicun: { changbang: number; lizhibang: number };
  }

  export const Util: {
    xiangting(shoupai: Shoupai): number;
    xiangting_qidui(shoupai: Shoupai): number;
    xiangting_guoshi(shoupai: Shoupai): number;
    xiangting_yiban(shoupai: Shoupai): number;
    tingpai(shoupai: Shoupai): string[];
    hule(shoupai: Shoupai, rongpai: string | null, param: HuleParam): HuleResult;
    hule_param(param?: Record<string, unknown>): HuleParam;
    hule_mianzi(shoupai: Shoupai, rongpai: string): unknown[];
  };

  export const Game: {
    get_dapai(rule: MajiangRule, shoupai: Shoupai): string[] | null;
    get_chi_mianzi(
      rule: MajiangRule, shoupai: Shoupai, p: string, paishu: number,
    ): string[] | null;
    get_peng_mianzi(
      rule: MajiangRule, shoupai: Shoupai, p: string, paishu: number,
    ): string[] | null;
    get_gang_mianzi(
      rule: MajiangRule, shoupai: Shoupai, p: string | null,
      paishu: number, n_gang: number,
    ): string[] | null;
    allow_lizhi(
      rule: MajiangRule, shoupai: Shoupai, p: string | null,
      paishu: number, defen: number,
    ): boolean | string[];
    allow_hule(
      rule: MajiangRule, shoupai: Shoupai, p: string | null,
      zhuangfeng: number, menfeng: number, hupai: boolean,
      neng_rong?: boolean,
    ): boolean;
    allow_pingju(rule: MajiangRule, shoupai: Shoupai, diyizimo: boolean): boolean;
  };

  export function rule(param?: Record<string, unknown>): MajiangRule;
}

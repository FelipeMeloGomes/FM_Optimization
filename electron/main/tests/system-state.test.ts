import { describe, expect, it, vi } from 'vitest';
import type { PowerSetting, RegistryCheck } from '../services/optimization-checks';
import {
  createSystemStateReader,
  type ExecFileFn,
  parsePowerQuery,
  parseRegistryQuery,
  parseTcpGlobal,
  powerCheckValue,
  registryCheckValue,
  tcpCheckValue,
} from '../services/system-state';

const registryCheck: RegistryCheck = {
  kind: 'registry',
  key: 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Search',
  value: 'searchboxtaskbarmode',
  type: 'REG_DWORD',
  expected: '0',
};

const registryCheckId =
  'registry:hkcu\\software\\microsoft\\windows\\currentversion\\search|searchboxtaskbarmode';

function execThrowing(error: Error): ExecFileFn {
  return vi.fn(async () => {
    throw error;
  });
}

describe('parsers de estado do Windows', () => {
  it('lê valores de reg query ignorando o cabeçalho da chave', () => {
    const output = [
      'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Search',
      '    SearchboxTaskbarMode    REG_DWORD    0x0',
      '    SearchOnTaskbarMode    REG_DWORD    0x2',
    ].join('\n');

    expect(parseRegistryQuery(output).get('searchboxtaskbarmode')).toBe('0');
    const byCheckId = new Map([[registryCheckId, { state: 'value' as const, value: '0' }]]);
    expect(registryCheckValue(registryCheck, byCheckId)).toEqual({ state: 'value', value: '0' });
  });

  it('devolve desconhecido quando a verificação não foi lida', () => {
    expect(registryCheckValue(registryCheck, new Map())).toEqual({ state: 'unknown' });
  });

  it('lê a saída do netsh usando os rótulos do Windows', () => {
    const output = [
      'Receive-Side Scaling State          : enabled',
      'Receive Segment Coalescing State     : disabled',
      'Direct Cache Access (DCA)            : enable',
      'Receive Window Auto-Tuning Level    : normal',
    ].join('\n');

    const parsed = parseTcpGlobal(output);
    expect(parsed.get('receive-side scaling state')).toBe('enabled');
    expect(parsed.get('direct cache access (dca)')).toBe('enabled');
  });

  it('lê os índices AC e DC do powercfg', () => {
    const output = [
      '  Current AC Power Setting Index: 0x00000000',
      '  Current DC Power Setting Index: 0x00000001',
    ].join('\n');
    expect(parsePowerQuery(output).get('ac')).toBe('0');
    expect(parsePowerQuery(output).get('dc')).toBe('1');
  });
});

describe('SystemStateReader', () => {
  it('executa as consultas reais e devolve os valores normalizados', async () => {
    const calls: string[] = [];
    const exec: ExecFileFn = vi.fn(async (file, args) => {
      calls.push(`${file} ${args.join(' ')}`);
      if (file === 'reg.exe') {
        return {
          stdout: '    SearchboxTaskbarMode    REG_DWORD    0x0',
          stderr: '',
        };
      }
      if (file === 'netsh.exe') {
        return {
          stdout: 'Receive Segment Coalescing State     : disabled',
          stderr: '',
        };
      }
      return {
        stdout: '  Current AC Power Setting Index: 0x00000001',
        stderr: '',
      };
    });

    const reader = createSystemStateReader(exec);
    const [registry, tcp, power] = await Promise.all([
      reader.readRegistry([registryCheck]),
      reader.readTcp(),
      reader.readPower(['cpmincores']),
    ]);

    expect(calls).toContain(`reg.exe query ${registryCheck.key}`);
    expect(calls).toContain('netsh.exe int tcp show global');
    expect(calls).toContain('powercfg.exe /q SCHEME_CURRENT SUB_PROCESSOR CPMINCORES');
    expect(registry.get(registryCheckId)).toEqual({ state: 'value', value: '0' });
    expect(tcpCheckValue({ kind: 'tcp', setting: 'rsc', expected: 'disabled' }, tcp)).toEqual({
      state: 'value',
      value: 'disabled',
    });
    expect(powerCheckValue({ kind: 'power', setting: 'cpmincores', expected: '1' }, power)).toEqual(
      {
        state: 'value',
        value: '1',
      }
    );
  });

  it('trata valor ausente em chave legível como ausente, não como desconhecido', async () => {
    const exec: ExecFileFn = vi.fn(async () => ({
      stdout: [
        'HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Search',
        '    OutroValor    REG_DWORD    0x1',
      ].join('\n'),
      stderr: '',
    }));

    const registry = await createSystemStateReader(exec).readRegistry([registryCheck]);
    expect(registry.get(registryCheckId)).toEqual({ state: 'absent' });
  });

  it('trata chave inexistente como ausente, porque o ajuste comprovadamente falta', async () => {
    const exec = execThrowing(
      Object.assign(new Error('Command failed'), {
        stderr: 'ERROR: The system was unable to find the specified registry key or value.',
      })
    );

    const registry = await createSystemStateReader(exec).readRegistry([registryCheck]);
    expect(registry.get(registryCheckId)).toEqual({ state: 'absent' });
  });

  it('trata acesso negado como desconhecido, porque não deu para ler', async () => {
    const exec = execThrowing(
      Object.assign(new Error('Command failed'), { stderr: 'ERROR: Access is denied.' })
    );

    const registry = await createSystemStateReader(exec).readRegistry([registryCheck]);
    expect(registry.get(registryCheckId)).toEqual({ state: 'unknown' });
  });

  it('devolve desconhecido quando uma consulta falha sem detalhe, sem derrubar a análise', async () => {
    const exec = execThrowing(new Error('acesso negado'));
    const reader = createSystemStateReader(exec);
    const [registry, tcp, power] = await Promise.all([
      reader.readRegistry([registryCheck]),
      reader.readTcp(),
      reader.readPower(['standby-ac', 'standby-dc'] as PowerSetting[]),
    ]);

    expect(registry.get(registryCheckId)).toEqual({ state: 'unknown' });
    expect(tcp).toBeNull();
    expect([...power.values()]).toEqual([null, null]);
  });

  it('reconhece a etiqueta real de DCA do Windows', async () => {
    const exec: ExecFileFn = vi.fn(async (file) =>
      file === 'netsh.exe'
        ? { stdout: 'Direct Cache Access (DCA)            : enabled', stderr: '' }
        : { stdout: '', stderr: '' }
    );

    const tcp = await createSystemStateReader(exec).readTcp();
    expect(tcpCheckValue({ kind: 'tcp', setting: 'dca', expected: 'enabled' }, tcp)).toEqual({
      state: 'value',
      value: 'enabled',
    });
  });
});

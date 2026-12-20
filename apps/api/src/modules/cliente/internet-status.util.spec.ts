import { interpretarEstadoInternet } from './cliente.service';

describe('interpretarEstadoInternet', () => {
  it('recognizes explicit online and offline states', () => {
    expect(interpretarEstadoInternet({ status: 'online' })).toBe(true);
    expect(interpretarEstadoInternet({ status: 'offline' })).toBe(false);
    expect(interpretarEstadoInternet({ online: false })).toBe(false);
    expect(interpretarEstadoInternet({ status: 'inativo' })).toBe(false);
    expect(interpretarEstadoInternet({ status: 'Não conectado' })).toBe(false);
  });

  it('treats missing or mixed status data as unknown', () => {
    expect(interpretarEstadoInternet(null)).toBeNull();
    expect(interpretarEstadoInternet({ detail: 'unavailable' })).toBeNull();
    expect(
      interpretarEstadoInternet([{ status: 'offline' }, { status: 'unknown' }]),
    ).toBeNull();
  });

  it('considers any active session sufficient to keep a customer online', () => {
    expect(
      interpretarEstadoInternet([{ status: 'offline' }, { status: 'online' }]),
    ).toBe(true);
    expect(
      interpretarEstadoInternet([{ status: 'offline' }, { status: 'offline' }]),
    ).toBe(false);
    expect(interpretarEstadoInternet([])).toBe(false);
  });
});

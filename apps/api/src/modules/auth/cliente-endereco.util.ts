type JsonRecord = Record<string, unknown>;

function str(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t.length ? t : undefined;
}

/**
 * Monta um texto de endereço a partir do JSON do cliente ISPBOX (campos variam por instalação).
 */
export function montarEnderecoCliente(cliente: JsonRecord): string | null {
  const direto =
    str(cliente.endereco) ??
    str(cliente.enderecoCompleto) ??
    str(cliente.enderecoPrincipal) ??
    str(cliente.enderecoInstalacao);
  if (direto) return direto;

  const log = str(cliente.logradouro) ?? str(cliente.rua);
  const num = str(cliente.numero) ?? str(cliente.enderecoNumero);
  const comp = str(cliente.complemento);
  const bai = str(cliente.bairro);
  const cid = str(cliente.cidade) ?? str(cliente.municipio);
  const uf = str(cliente.uf) ?? str(cliente.estado);
  const cep = str(cliente.cep);

  const line1 = log && num ? `${log}, ${num}` : log ?? num;
  const line2 = [comp, bai].filter(Boolean).join(' · ');
  const line3 = [cid && uf ? `${cid} - ${uf}` : cid ?? uf, cep].filter(Boolean).join(' · ');
  const parts = [line1, line2, line3].filter(Boolean);
  if (parts.length) return parts.join(' · ');

  const nested = cliente.endereco;
  if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
    return montarEnderecoCliente(nested as JsonRecord);
  }

  return null;
}

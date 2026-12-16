import { LIMITE_FOTO_RESPOSTA } from '@digiowa/contract';
import { launchCamera, launchImageLibrary, type ImagePickerResponse } from 'react-native-image-picker';

/** Lado maior da foto da Aula, em pixels, e qualidade JPEG: mantém o pacote abaixo de 5 MB. */
const LADO_MAXIMO = 1280;
const QUALIDADE = 0.7;
/** Foto da resposta do aluno (5.4): menor, para caber no envio e em aparelho de entrada. */
const LADO_RESPOSTA = 1024;
const QUALIDADE_RESPOSTA = 0.6;
const ACEITOS = ['image/jpeg', 'image/png', 'image/webp'];

export type FotoEscolhida = { ok: true; dados: string; bytes: number } | { ok: false; erro: string } | null;

/** Converte a resposta da biblioteca em data URL base64, no formato que o contrato aceita. */
function paraDataUrl(r: ImagePickerResponse, origem: 'galeria' | 'câmera'): FotoEscolhida {
  if (r.didCancel) return null;
  if (r.errorCode) {
    if (r.errorCode === 'camera_unavailable') return { ok: false, erro: 'Este aparelho não tem câmera disponível.' };
    if (r.errorCode === 'permission') return { ok: false, erro: `Sem permissão para abrir a ${origem}.` };
    return { ok: false, erro: 'Não foi possível abrir a foto.' };
  }
  const a = r.assets?.[0];
  if (!a?.base64 || !a.type) return { ok: false, erro: 'Não foi possível ler a foto.' };
  if (!ACEITOS.includes(a.type)) return { ok: false, erro: 'Use uma foto JPEG, PNG ou WebP.' };
  return { ok: true, dados: `data:${a.type};base64,${a.base64}`, bytes: Math.round((a.base64.length * 3) / 4) };
}

/**
 * Abre a galeria do sistema (react-native-image-picker) e devolve a foto já reduzida.
 * `null` quando o professor cancela.
 */
export async function escolherFotoDaGaleria(): Promise<FotoEscolhida> {
  const r = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: 1,
    maxWidth: LADO_MAXIMO,
    maxHeight: LADO_MAXIMO,
    quality: QUALIDADE,
    includeBase64: true,
    restrictMimeTypes: ACEITOS,
  });
  return paraDataUrl(r, 'galeria');
}

/**
 * Abre a câmera do aparelho para a questão de foto do aluno. A foto não vai para a galeria;
 * fica só nas respostas do app até ser enviada. `null` quando o aluno cancela.
 */
export async function tirarFotoDaResposta(): Promise<FotoEscolhida> {
  const r = await launchCamera({
    mediaType: 'photo',
    cameraType: 'back',
    saveToPhotos: false,
    maxWidth: LADO_RESPOSTA,
    maxHeight: LADO_RESPOSTA,
    quality: QUALIDADE_RESPOSTA,
    includeBase64: true,
  });
  const f = paraDataUrl(r, 'câmera');
  if (f?.ok && f.dados.length > LIMITE_FOTO_RESPOSTA) return { ok: false, erro: 'A foto ficou grande demais. Tente de novo com menos detalhes no fundo.' };
  return f;
}

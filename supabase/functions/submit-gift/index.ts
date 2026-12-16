// Supabase Edge Function: submit-gift ("El Cadenero en el Servidor")
// Runtime: Deno (Supabase Edge Runtime)
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_ARCHETYPES = new Set(['atelier', 'hatbox', 'orb', 'cofre', 'bombonera', 'prisma']);
const VALID_SEALS = new Set(['deseo', 'carino', 'gratitud', 'nostalgia', 'alegria', 'paz', 'promesa', 'hogar']);
const VALID_PATTERNS = new Set(['liso', 'raya', 'motas', 'damasco', 'constelacion']);
const VALID_RIBBONS = new Set(['cruz', 'banda', 'diagonal']);
const VALID_BOWS = new Set(['lazo', 'roseton', 'nudo', 'sin']);
const VALID_CHARMS = new Set(['ninguno', 'estrella', 'campana', 'ramita']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

// Invisible / zero-width / directional override characters
const INVISIBLE_CHARS_RE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

// URLs, domains, shorteners, handles & phishing links
const URL_OR_LINK_RE =
  /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|xyz|gg|me|ly|co|app|link|click|info|biz|ru|cn|tk|dev|ai)(\/|\b)|bit\.ly|t\.me|wa\.me|tinyurl\.com)/i;

const EMAIL_IN_TEXT_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;

// Leetspeak character folding table
const LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
  '@': 'a',
  '$': 's',
  '!': 'i',
  '|': 'i',
};

// Baseline obfuscated slur/harassment roots caught even before OpenAI Moderation
const BANNED_LEET_ROOTS = [
  'puto',
  'puta',
  'pendej',
  'imbecil',
  'idiota',
  'estupid',
  'mierda',
  'cabron',
  'chinga',
  'verga',
  'culer',
  'malparid',
  'marica',
  'maricon',
  'zorra',
  'basura',
  'suicid',
  'matate',
  'mueret',
  'fuck',
  'bitch',
  'asshole',
  'killurself',
  'kys',
];

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizeAnswerForHash(input: string): string {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function maskEmail(email?: string | null): string | null {
  if (!email || !email.includes('@')) return null;
  const [local, domain] = email.split('@');
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function deLeetAndFold(text: string): string {
  const nfkc = text.normalize('NFKC').toLowerCase();
  let mapped = '';
  for (const ch of nfkc) {
    mapped += LEET_MAP[ch] ?? ch;
  }
  return mapped
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/(.)\1{2,}/g, '$1') // collapse 3+ repeated letters ("idi000taaa" -> "idiota")
    .replace(/[^a-z0-9]/g, '');
}

function containsPhoneNumber(text: string): boolean {
  // Strip common separators and check for 7+ consecutive digits (phone / WhatsApp numbers)
  const candidates = text.match(/(?:\+?\d[\d\s().-]{6,}\d)/g);
  if (!candidates) return false;
  return candidates.some((chunk) => chunk.replace(/\D/g, '').length >= 7);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método no permitido.' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const openAiKeyRaw = Deno.env.get('OPENAI_API_KEY')?.trim();
    const openAiKey =
      openAiKeyRaw && !openAiKeyRaw.includes('AQUI_TU_LLAVE') ? openAiKeyRaw : undefined;

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Configuración incompleta del servidor.' }, 500);
    }

    // ------------------------------------------------------------------------
    // PASO 1: Verificar JWT de usuario autenticado con Google (Cero anónimos)
    // ------------------------------------------------------------------------
    const authHeader = req.headers.get('Authorization') ?? '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) {
      return jsonResponse(
        { error: 'Inicia sesión con Google para dejar un regalo.' },
        401
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const {
      data: { user },
      error: authErr,
    } = await supabaseAdmin.auth.getUser(jwt);

    if (authErr || !user) {
      return jsonResponse({ error: 'Sesión inválida o expirada. Vuelve a entrar con Google.' }, 401);
    }

    const providers: string[] = Array.isArray(user.app_metadata?.providers)
      ? user.app_metadata.providers
      : [];
    const hasGoogleIdentity =
      user.app_metadata?.provider === 'google' ||
      providers.includes('google') ||
      (user.identities ?? []).some((id) => id.provider === 'google');

    if (!hasGoogleIdentity) {
      return jsonResponse(
        { error: 'Solo se permiten cuentas verificadas con Google OAuth.' },
        403
      );
    }

    const body = await req.json();
    const treeId = String(body.treeId ?? '').trim();
    const rawMessage = String(body.message ?? '');
    const archetype = String(body.archetype ?? 'atelier');
    const seal = String(body.seal ?? 'deseo');
    const boxColor = String(body.boxColor ?? '#efeae0');
    const ribbonColor = String(body.ribbonColor ?? '#d8b777');
    const pattern = String(body.pattern ?? 'liso');
    const ribbonStyle = String(body.ribbonStyle ?? 'cruz');
    const bowStyle = String(body.bowStyle ?? 'lazo');
    const charm = String(body.charm ?? 'ninguno');
    const secretAnswer = String(body.secretAnswer ?? '');
    const vipToken = String(body.vipToken ?? '').trim();
    // Opt-in anonymity: hides the name in the public UI only; auth, rate limits and moderation are unchanged.
    const isAnonymous = body.isAnonymous === true;

    if (!treeId) {
      return jsonResponse({ error: 'Falta identificar el árbol destino.' }, 400);
    }
    if (!VALID_ARCHETYPES.has(archetype) || !VALID_SEALS.has(seal)) {
      return jsonResponse({ error: 'Pieza o sello de lacre inválido.' }, 400);
    }
    if (
      !VALID_PATTERNS.has(pattern) ||
      !VALID_RIBBONS.has(ribbonStyle) ||
      !VALID_BOWS.has(bowStyle) ||
      !VALID_CHARMS.has(charm)
    ) {
      return jsonResponse({ error: 'Acabado de la pieza inválido.' }, 400);
    }
    if (!HEX_COLOR_RE.test(boxColor) || !HEX_COLOR_RE.test(ribbonColor)) {
      return jsonResponse({ error: 'Paleta de color inválida.' }, 400);
    }

    // Cargar configuración del árbol
    const { data: tree, error: treeErr } = await supabaseAdmin
      .from('trees')
      .select(
        'id, owner_id, privacy_mode, secret_answer_hash, require_approval, unlock_at'
      )
      .eq('id', treeId)
      .single();

    if (treeErr || !tree) {
      return jsonResponse({ error: 'El árbol solicitado no existe.' }, 404);
    }

    // Máximo 2 regalos por usuario en el mismo árbol (excluyendo rechazados)
    const { count: userGiftCount, error: countErr } = await supabaseAdmin
      .from('gifts')
      .select('id', { count: 'exact', head: true })
      .eq('tree_id', treeId)
      .eq('sender_user_id', user.id)
      .neq('status', 'rejected');

    if (countErr) {
      return jsonResponse({ error: 'Error al verificar límite de regalos.' }, 500);
    }
    if ((userGiftCount ?? 0) >= 2) {
      return jsonResponse(
        { error: 'Ya alcanzaste el límite máximo de 2 regalos en este árbol.' },
        429
      );
    }

    // ------------------------------------------------------------------------
    // PASO 2: Puerta de Privacidad (`secret_question` o `vip_invite`)
    // (El dueño del propio árbol puede dejar un regalo sin gastar invitación)
    // ------------------------------------------------------------------------
    const isOwner = user.id === tree.owner_id;

    if (!isOwner && tree.privacy_mode === 'secret_question') {
      if (!secretAnswer.trim() || !tree.secret_answer_hash) {
        return jsonResponse(
          { error: 'Responde la pregunta secreta del anfitrión para continuar.' },
          403
        );
      }
      const normalized = normalizeAnswerForHash(secretAnswer);
      const candidateHash = await sha256Hex(normalized);
      const expected = String(tree.secret_answer_hash).trim().toLowerCase();

      const matchesHash = timingSafeEqualStr(candidateHash, expected);
      const matchesPlainFallback = timingSafeEqualStr(
        normalized,
        normalizeAnswerForHash(expected)
      );

      if (!matchesHash && !matchesPlainFallback) {
        return jsonResponse(
          { error: 'La respuesta a la pregunta secreta no es correcta.' },
          403
        );
      }
    }

    if (!isOwner && tree.privacy_mode === 'vip_invite') {
      if (!vipToken) {
        return jsonResponse(
          { error: 'Este árbol requiere un enlace de invitación VIP de un solo uso.' },
          403
        );
      }
      // Pre-verificar que el token exista y esté disponible antes de correr IA
      const { data: inviteCheck } = await supabaseAdmin
        .from('vip_invites')
        .select('id, used_at')
        .eq('tree_id', treeId)
        .eq('token', vipToken)
        .maybeSingle();

      if (!inviteCheck || inviteCheck.used_at !== null) {
        return jsonResponse(
          { error: 'Esta invitación VIP no es válida o ya fue utilizada.' },
          403
        );
      }
    }

    // ------------------------------------------------------------------------
    // PASO 3: Sanitización NFKC, bloqueo de URLs/phishing/teléfonos y leetspeak
    // ------------------------------------------------------------------------
    const cleanMessage = rawMessage
      .normalize('NFKC')
      .replace(INVISIBLE_CHARS_RE, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleanMessage.length < 2 || cleanMessage.length > 220) {
      return jsonResponse(
        { error: 'Tu dedicatoria debe tener entre 2 y 220 caracteres.' },
        400
      );
    }

    if (URL_OR_LINK_RE.test(cleanMessage) || EMAIL_IN_TEXT_RE.test(cleanMessage)) {
      return jsonResponse(
        { error: 'Por seguridad no se permiten enlaces web, correos ni dominios en las cartas.' },
        400
      );
    }

    if (containsPhoneNumber(cleanMessage)) {
      return jsonResponse(
        { error: 'Por privacidad no incluyas números telefónicos en la dedicatoria.' },
        400
      );
    }

    const folded = deLeetAndFold(cleanMessage);
    if (BANNED_LEET_ROOTS.some((root) => folded.includes(root))) {
      return jsonResponse(
        {
          error:
            'Tu mensaje contiene lenguaje ofensivo o inapropiado. Solsticio es un espacio de afecto.',
        },
        400
      );
    }

    // ------------------------------------------------------------------------
    // PASO 4: Moderación Semántica con OpenAI (`omni-moderation-latest`)
    // Bloquea acoso, odio, amenazas, autolesión o bullying pasivo-agresivo
    // ------------------------------------------------------------------------
    let aiVerified = false;

    if (openAiKey) {
      const modRes = await fetch('https://api.openai.com/v1/moderations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'omni-moderation-latest',
          input: cleanMessage,
        }),
      });

      if (!modRes.ok) {
        return jsonResponse(
          { error: 'El servicio de verificación IA no pudo validar el mensaje. Intenta en unos segundos.' },
          502
        );
      }

      const modJson = await modRes.json();
      const result = modJson?.results?.[0];
      const scores: Record<string, number> = result?.category_scores ?? {};

      // Umbrales más estrictos que el flag por defecto para frenar bullying sutil o pasivo-agresivo
      const highToxicity =
        Boolean(result?.flagged) ||
        (scores['harassment'] ?? 0) > 0.28 ||
        (scores['harassment/threatening'] ?? 0) > 0.12 ||
        (scores['hate'] ?? 0) > 0.22 ||
        (scores['hate/threatening'] ?? 0) > 0.12 ||
        (scores['violence'] ?? 0) > 0.28 ||
        (scores['self-harm'] ?? 0) > 0.15 ||
        (scores['sexual'] ?? 0) > 0.28 ||
        (scores['illicit'] ?? 0) > 0.25;

      if (highToxicity) {
        return jsonResponse(
          {
            error:
              'La moderación inteligente detectó tono hostil o inapropiado. Escribe un mensaje cálido y respetuoso.',
          },
          400
        );
      }

      aiVerified = true;
    } else {
      // Sin OPENAI_API_KEY configurada: el escudo local del servidor ya validó JWT Google, NFKC, URLs/teléfonos y leetspeak.
      aiVerified = false;
    }

    // Consumir atómicamente el token VIP de un solo uso justo antes de insertar
    if (!isOwner && tree.privacy_mode === 'vip_invite') {
      const { data: consumedInvite, error: consumeErr } = await supabaseAdmin
        .from('vip_invites')
        .update({
          used_by: user.id,
          used_at: new Date().toISOString(),
        })
        .eq('tree_id', treeId)
        .eq('token', vipToken)
        .is('used_at', null)
        .select('id')
        .maybeSingle();

      if (consumeErr || !consumedInvite) {
        return jsonResponse(
          { error: 'Esta invitación VIP acaba de ser utilizada.' },
          403
        );
      }
    }

    // ------------------------------------------------------------------------
    // PASO 5: Calcular posición 3D en el pedestal y guardar regalo
    // ------------------------------------------------------------------------
    const { count: totalGiftsOnTree } = await supabaseAdmin
      .from('gifts')
      .select('id', { count: 'exact', head: true })
      .eq('tree_id', treeId)
      .neq('status', 'rejected');

    const idx = totalGiftsOnTree ?? 0;
    const goldenAngle = 2.3999632;
    const theta = idx * goldenAngle + (Math.random() - 0.5) * 0.3;
    const radius = 1.48 + (idx % 3) * 0.15;
    const spawnX = Number((Math.cos(theta) * radius).toFixed(4));
    const spawnZ = Number((Math.sin(theta) * radius).toFixed(4));
    const rotationY = Number((Math.random() * Math.PI * 2).toFixed(4));

    const senderName =
      String(
        user.user_metadata?.full_name ??
          user.user_metadata?.name ??
          user.email?.split('@')[0] ??
          'Invitado'
      )
        .normalize('NFKC')
        .slice(0, 64)
        .trim() || 'Invitado';

    const senderAvatar =
      String(user.user_metadata?.avatar_url ?? user.user_metadata?.picture ?? '').trim() ||
      null;

    const finalStatus =
      isOwner || !tree.require_approval ? 'approved' : 'pending';

    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from('gifts')
      .insert({
        tree_id: treeId,
        sender_user_id: user.id,
        sender_name: senderName,
        sender_avatar: senderAvatar,
        sender_email_masked: maskEmail(user.email),
        message: cleanMessage,
        box_color: boxColor,
        ribbon_color: ribbonColor,
        archetype,
        seal,
        pattern,
        ribbon_style: ribbonStyle,
        bow_style: bowStyle,
        charm,
        is_anonymous: isAnonymous,
        status: finalStatus,
        ai_verified: aiVerified,
        spawn_x: spawnX,
        spawn_z: spawnZ,
        rotation_y: rotationY,
      })
      .select(
        'id, tree_id, sender_user_id, sender_name, sender_avatar, sender_email_masked, is_anonymous, box_color, ribbon_color, archetype, seal, pattern, ribbon_style, bow_style, charm, status, ai_verified, spawn_x, spawn_z, rotation_y, created_at'
      )
      .single();

    if (insertErr || !inserted) {
      return jsonResponse({ error: 'No se pudo guardar el regalo.' }, 500);
    }

    const isTimeLocked =
      Boolean(tree.unlock_at) && new Date(tree.unlock_at).getTime() > Date.now();

    return jsonResponse({
      ok: true,
      status: finalStatus,
      gift: {
        ...inserted,
        is_locked: isTimeLocked,
        message: finalStatus === 'approved' && !isTimeLocked ? cleanMessage : null,
      },
    });
  } catch {
    return jsonResponse({ error: 'Error inesperado al procesar el regalo.' }, 500);
  }
});

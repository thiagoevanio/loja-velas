// Mensagens de erro do login em português simples.
const MESSAGES = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'Esse e-mail não parece válido.',
  'auth/too-many-requests': 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
  'auth/weak-password': 'A senha precisa ter pelo menos 8 caracteres.',
  'auth/requires-recent-login': 'Por segurança, saia e entre de novo com o Google antes de criar ou trocar a senha.',
  'auth/operation-not-allowed': 'O login com e-mail e senha ainda não foi ligado no Firebase (Authentication → Método de login → E-mail/senha).',
  'auth/provider-already-linked': 'Essa conta já tem senha. Use o campo de troca de senha.',
  'auth/credential-already-in-use': 'Esse e-mail já está ligado a outra conta.',
  'auth/network-request-failed': 'Sem conexão com a internet. Tente de novo.',
};

export const authMessage = (e) => MESSAGES[e?.code] || 'Não foi possível concluir. Tente novamente.';

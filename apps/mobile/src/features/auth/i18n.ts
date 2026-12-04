import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@runmon/contracts';
import { defineMessages } from '@/shared/i18n/messages';

const fr = {
  welcome: {
    tagline: 'Vos sorties font grandir des créatures.',
    body: 'Courez ou marchez : chaque mètre fait progresser votre compagnon, et des créatures sauvages vous suivent en chemin.',
    start: 'Commencer',
  },
  haveAccount: 'J’ai déjà un compte',
  email: 'E-mail',
  password: 'Mot de passe',
  signIn: {
    title: 'Connexion',
    submit: 'Se connecter',
    forgot: 'Mot de passe oublié ?',
    createAccount: 'Créer un compte',
    invalidCredentials: 'E-mail ou mot de passe incorrect.',
  },
  signUp: {
    title: 'Créer un compte',
    displayName: 'Nom affiché',
    displayNameHint: 'Visible par les autres joueurs, en ligue et dans votre équipe.',
    passwordHint: `Au moins ${PASSWORD_MIN_LENGTH} caractères.`,
    submit: 'Créer mon compte',
    emailTaken: 'Un compte existe déjà avec cette adresse.',
  },
  forgot: {
    title: 'Mot de passe oublié',
    submit: 'Recevoir un lien',
    sentTitle: 'Vérifiez vos e-mails',
    sentBody:
      'Si un compte correspond à cette adresse, un lien de réinitialisation vient d’y être envoyé.',
    back: 'Retour à la connexion',
  },
  /** Par type d'erreur de validation (mêmes textes que les schémas des contrats). */
  fields: {
    email: {
      too_small: 'Saisissez votre adresse e-mail.',
      invalid_format: 'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.',
      too_big: 'Au plus 254 caractères.',
    },
    currentPassword: {
      too_small: 'Saisissez votre mot de passe.',
      too_big: `Au plus ${PASSWORD_MAX_LENGTH} caractères.`,
    },
    newPassword: {
      too_small: `Au moins ${PASSWORD_MIN_LENGTH} caractères.`,
      too_big: `Au plus ${PASSWORD_MAX_LENGTH} caractères.`,
    },
    displayName: { too_small: 'Choisissez un nom affiché.', too_big: 'Au plus 80 caractères.' },
  },
};

export const authMessages = defineMessages({
  fr,
  en: {
    welcome: {
      tagline: 'Your runs grow creatures.',
      body: 'Run or walk: every metre levels up your companion, and wild creatures follow you along the way.',
      start: 'Get started',
    },
    haveAccount: 'I already have an account',
    email: 'Email',
    password: 'Password',
    signIn: {
      title: 'Sign in',
      submit: 'Sign in',
      forgot: 'Forgot your password?',
      createAccount: 'Create an account',
      invalidCredentials: 'Incorrect email or password.',
    },
    signUp: {
      title: 'Create an account',
      displayName: 'Display name',
      displayNameHint: 'Visible to other players, in the league and in your crew.',
      passwordHint: `At least ${PASSWORD_MIN_LENGTH} characters.`,
      submit: 'Create my account',
      emailTaken: 'An account already exists with this email.',
    },
    forgot: {
      title: 'Forgot password',
      submit: 'Send me a link',
      sentTitle: 'Check your email',
      sentBody: 'If an account matches this address, a reset link has just been sent to it.',
      back: 'Back to sign in',
    },
    fields: {
      email: {
        too_small: 'Enter your email address.',
        invalid_format: 'Enter a valid email address, for example name@example.com.',
        too_big: 'At most 254 characters.',
      },
      currentPassword: {
        too_small: 'Enter your password.',
        too_big: `At most ${PASSWORD_MAX_LENGTH} characters.`,
      },
      newPassword: {
        too_small: `At least ${PASSWORD_MIN_LENGTH} characters.`,
        too_big: `At most ${PASSWORD_MAX_LENGTH} characters.`,
      },
      displayName: { too_small: 'Choose a display name.', too_big: 'At most 80 characters.' },
    },
  },
  es: {
    welcome: {
      tagline: 'Tus salidas hacen crecer criaturas.',
      body: 'Corre o camina: cada metro hace progresar a tu compañero, y criaturas salvajes te siguen por el camino.',
      start: 'Empezar',
    },
    haveAccount: 'Ya tengo una cuenta',
    email: 'Correo electrónico',
    password: 'Contraseña',
    signIn: {
      title: 'Iniciar sesión',
      submit: 'Iniciar sesión',
      forgot: '¿Has olvidado la contraseña?',
      createAccount: 'Crear una cuenta',
      invalidCredentials: 'Correo o contraseña incorrectos.',
    },
    signUp: {
      title: 'Crear una cuenta',
      displayName: 'Nombre visible',
      displayNameHint: 'Visible para los demás jugadores, en la liga y en tu grupo.',
      passwordHint: `Al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
      submit: 'Crear mi cuenta',
      emailTaken: 'Ya existe una cuenta con este correo.',
    },
    forgot: {
      title: 'Contraseña olvidada',
      submit: 'Recibir un enlace',
      sentTitle: 'Revisa tu correo',
      sentBody:
        'Si hay una cuenta con esta dirección, se le acaba de enviar un enlace para restablecer la contraseña.',
      back: 'Volver a iniciar sesión',
    },
    fields: {
      email: {
        too_small: 'Introduce tu correo electrónico.',
        invalid_format: 'Introduce un correo válido, por ejemplo nombre@ejemplo.es.',
        too_big: 'Como máximo 254 caracteres.',
      },
      currentPassword: {
        too_small: 'Introduce tu contraseña.',
        too_big: `Como máximo ${PASSWORD_MAX_LENGTH} caracteres.`,
      },
      newPassword: {
        too_small: `Al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
        too_big: `Como máximo ${PASSWORD_MAX_LENGTH} caracteres.`,
      },
      displayName: { too_small: 'Elige un nombre visible.', too_big: 'Como máximo 80 caracteres.' },
    },
  },
});

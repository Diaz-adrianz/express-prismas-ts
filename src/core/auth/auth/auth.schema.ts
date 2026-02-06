import { JwtPayload } from 'jsonwebtoken';
import * as y from 'yup';

export type AccessPayload = JwtPayload & {
  sub: string;
  sid: string;
};

export type RefreshPayload = {
  sub: string;
  sid: string;
};

export type SessionCache = {
  sub: string;
  sid: string;
  nm: string;
  rls: string[];
  rth: string;
  cat: number;
};

export const userPasswordSchema = y
  .string()
  .min(8, 'Minimum 8 characters')
  .max(12, 'Maximum 12 characters')
  .matches(/[A-Z]/, 'Must contain at least one uppercase letter')
  .matches(/[a-z]/, 'Must contain at least one lowercase letter')
  .matches(/[0-9]/, 'Must contain at least one number')
  .matches(/[^A-Za-z0-9]/, 'Must contain at least one symbol');

export type UserPassword = y.InferType<typeof userPasswordSchema>;

// sign up
export const SignUpSchema = y.object({
  name: y
    .string()
    .min(3, 'Minimum 3 characters')
    .max(16, 'Maximum 16 characters')
    .required(),
  email: y.string().email().required(),
  password: userPasswordSchema.required(),
});

export type SignUp = y.InferType<typeof SignUpSchema> & {
  origin?: string;
};

// sign in
export const SignInSchema = y.object({
  email: y.string().email().required(),
  password: y
    .string()
    .required()
    .min(8, 'Minimum 8 characters')
    .max(12, 'Maximum 12 characters'),
});

export type SignIn = y.InferType<typeof SignInSchema>;

// email verification
export const SendEmailVerificationSchema = y.object({
  email: y.string().email().required(),
});

export type SendEmailVerification = y.InferType<
  typeof SendEmailVerificationSchema
> & {
  origin?: string;
};

// verify email
export const VerifyEmailSchema = y.object({
  token: y.string().required(),
});

export type VerifyEmail = y.InferType<typeof VerifyEmailSchema>;

// email verification
export const forgotPasswordSchema = y.object({
  email: y.string().email().required(),
});

export type ForgotPassword = y.InferType<typeof forgotPasswordSchema> & {
  origin?: string;
};

// verify email
export const resetPasswordSchema = y.object({
  token: y.string().required(),
  password: userPasswordSchema.required(),
});

export type ResetPassword = y.InferType<typeof resetPasswordSchema>;

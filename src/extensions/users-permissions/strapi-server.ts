/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Core } from '@strapi/strapi';

export default ({ strapi }: { strapi: Core.Strapi }) => {
  // Return a plugin extension that overrides the auth callback to support phone login
  return {
    controllers: {
      auth: {
        async callback(ctx: any) {
          const up: any = (strapi as any).plugin('users-permissions');

          const params = ctx.request.body || {};
          const identifier: string | undefined = params.identifier;
          const phoneNumber: string | undefined = params.phoneNumber;
          const password: string | undefined = params.password;

          if (!password) {
            return ctx.badRequest('ValidationError', { message: [{ messages: [{ id: 'Auth.form.error.password.provide' }] }] });
          }

          // Decide whether we authenticate by email or phoneNumber
          const looksLikeEmail = typeof identifier === 'string' && identifier.includes('@');
          const where: Record<string, any> = {};
          if (phoneNumber && typeof phoneNumber === 'string') {
            where.phoneNumber = phoneNumber.trim();
          } else if (identifier && !looksLikeEmail) {
            where.phoneNumber = identifier.trim();
          } else if (identifier && looksLikeEmail) {
            where.email = identifier.toLowerCase().trim();
          }

          if (!where.phoneNumber && !where.email) {
            return ctx.badRequest('ValidationError', { message: [{ messages: [{ id: 'Auth.form.error.email.provide' }] }] });
          }

          // Find the user
          const user = await (strapi as any).db
            .query('plugin::users-permissions.user')
            .findOne({ where });

          if (!user) {
            return ctx.badRequest('ValidationError', { message: [{ messages: [{ id: 'Auth.form.error.invalid' }] }] });
          }

          // Check if the user is confirmed (if such a flag exists) and not blocked
          if (Object.prototype.hasOwnProperty.call(user, 'confirmed') && user.confirmed === false) {
            return ctx.badRequest('ValidationError', { message: [{ messages: [{ id: 'Auth.form.error.confirmed' }] }] });
          }
          if (user.blocked) {
            return ctx.badRequest('ValidationError', { message: [{ messages: [{ id: 'Auth.form.error.blocked' }] }] });
          }

          // Validate password
          const validPassword = await up.service('user').validatePassword(password, user.password);
          if (!validPassword) {
            return ctx.badRequest('ValidationError', { message: [{ messages: [{ id: 'Auth.form.error.invalid' }] }] });
          }

          // Issue JWT and sanitize user
          const jwt = up.service('jwt').issue({ id: user.id });
          const sanitizedUser = await up.service('user').sanitizeUser(user, ctx);

          ctx.send({ jwt, user: sanitizedUser });
        },
      },
    },
  };
};



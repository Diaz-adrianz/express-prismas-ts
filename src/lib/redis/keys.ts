export const keySessions = (sub: string) => `ssns:${sub}`;
export const keySession = (sid: string) => `ssn:${sid}`;
export const keyRefresh = (hash: string) => `rt:${hash}`;
export const keyPerms = (roleName: string) => `perms:${roleName}`;
export const keyEmailVerif = (token: string) => `emlvrf:${token}`;

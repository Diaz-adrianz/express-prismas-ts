const Keys = {
  SESSIONS: (sub: string) => `ssns:${sub}`,
  SESSION: (sid: string) => `ssn:${sid}`,
  REFRESH: (hash: string) => `rt:${hash}`,
  PERMISSION: (roleName: string) => `perms:${roleName}`,
  EMAIL_VERIF: (token: string) => `emlvrf:${token}`,
  RESET_PASS: (token: string) => `rstpss:${token}`,
};

export { Keys };

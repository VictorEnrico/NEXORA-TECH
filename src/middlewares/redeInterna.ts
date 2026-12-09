import { NextFunction, Request, Response } from "express";
import { ipNoCidr } from "../models/Ipv4";

/**
 * RNF07: só a rede interna acessa o sistema. Libera loopback e os CIDRs configurados
 * (VLANs 10, 20, 30 e 50); qualquer outra origem — como a VLAN 60 de visitantes — recebe 403.
 * É uma segunda camada: a primeira é a ACL entre VLANs no roteador/firewall.
 */
export function redeInterna(redesPermitidas: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!redesPermitidas.length) return next();
    const ip = (req.ip ?? "").replace(/^::ffff:/, "");
    if (ip === "127.0.0.1" || ip === "::1" || redesPermitidas.some((cidr) => ipNoCidr(ip, cidr))) return next();
    res.status(403).type("text/plain").send("Acesso permitido apenas pela rede interna da Nexora.");
  };
}

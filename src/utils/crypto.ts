import JSEncrypt from 'jsencrypt';

const PUBLIC_KEY_BASE64 =
    'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAozAyfPTAPGRSB93hQXolcS91uKmz5ITCDv5J77Hu4QD40fXeElDgZCmgb6fDOC0GO6xvn8XHCwupWGlaL918TCFUsvO918V9RIlU2oGmCJdSmpHUDKcKfuTpFZl5vSMc7QcZE6sfsnQtUMqBx3ZDlqz08B9Ej+aNwxqOpNXdgUTfMcHS77pxZz3xZJn6Eap06LR6PluRPevcXR+dz1wlMDVgyn2qtR9H+5wkj3v30wb1ap4gxGPNfQ5pugO/FyIPuC6b0zUZc5FFgA08nUtgfGwpcn40xPnjZF7cdKETcO3Gxw0cK3Cq2aeCBSDm9C+qc/c6/BcUmps9ekjyvrDzdwIDAQAB';

function toPem(base64Key: string): string {
    const chunks = base64Key.match(/.{1,64}/g) || [];
    return ['-----BEGIN PUBLIC KEY-----', ...chunks, '-----END PUBLIC KEY-----'].join('\n');
}

let encryptInstance: JSEncrypt | null = null;

function getEncrypt(): JSEncrypt {
    if (!encryptInstance) {
        encryptInstance = new JSEncrypt();
        encryptInstance.setPublicKey(toPem(PUBLIC_KEY_BASE64));
    }
    return encryptInstance;
}

/**
 * RSA encrypt the password before submitting to the login API.
 */
export function encryptPassword(password: string): string {
    const encrypted = getEncrypt().encrypt(password);
    if (!encrypted) {
        throw new Error('RSA encryption failed');
    }
    return encrypted;
}

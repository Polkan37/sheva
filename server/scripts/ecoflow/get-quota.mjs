
import { createHmac, randomInt } from 'node:crypto';

const {
    ECOFLOW_BASE_URL = 'https://api-e.ecoflow.com',
    ECOFLOW_ACCESS_KEY,
    ECOFLOW_SECRET_KEY,
    ECOFLOW_SN
} = process.env;

if (!ECOFLOW_ACCESS_KEY || !ECOFLOW_SECRET_KEY || !ECOFLOW_SN) {
    throw new Error('EcoFlow API credentials or serial number are missing');
}

async function getQuota() {
    const nonce = String(randomInt(100000, 1000000));
    const timestamp = String(Date.now());

    const signString = [
        `sn=${ECOFLOW_SN}`,
        `accessKey=${ECOFLOW_ACCESS_KEY}`,
        `nonce=${nonce}`,
        `timestamp=${timestamp}`
    ].join('&');

    const sign = createHmac('sha256', ECOFLOW_SECRET_KEY)
        .update(signString)
        .digest('hex');

    const url = new URL(
        '/iot-open/sign/device/quota/all',
        ECOFLOW_BASE_URL
    );

    url.searchParams.set('sn', ECOFLOW_SN);

    const response = await fetch(url, {
        method: 'GET',
        headers: {
            accessKey: ECOFLOW_ACCESS_KEY,
            nonce,
            timestamp,
            sign
        },
        signal: AbortSignal.timeout(10000)
    });

    const data = await response.json();

    console.log('HTTP status:', response.status);
    console.log(JSON.stringify(data, null, 2));

    if (!response.ok || String(data.code) !== '0') {
        process.exitCode = 1;
    }
}

getQuota().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});

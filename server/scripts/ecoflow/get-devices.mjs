
import { createHmac, randomInt } from 'node:crypto';

const {
    ECOFLOW_BASE_URL,
    ECOFLOW_ACCESS_KEY,
    ECOFLOW_SECRET_KEY
} = process.env;

if (!ECOFLOW_ACCESS_KEY || !ECOFLOW_SECRET_KEY) {
    throw new Error('EcoFlow API credentials are missing');
}

async function getDevices() {
    const nonce = String(randomInt(100000, 1000000));
    const timestamp = String(Date.now());

    const signString = [
        `accessKey=${ECOFLOW_ACCESS_KEY}`,
        `nonce=${nonce}`,
        `timestamp=${timestamp}`
    ].join('&');

    const sign = createHmac('sha256', ECOFLOW_SECRET_KEY)
        .update(signString)
        .digest('hex');

    const response = await fetch(
        `${ECOFLOW_BASE_URL || 'https://api-e.ecoflow.com'}/iot-open/sign/device/list`,
        {
            method: 'GET',
            headers: {
                accessKey: ECOFLOW_ACCESS_KEY,
                nonce,
                timestamp,
                sign
            },
            signal: AbortSignal.timeout(10000)
        }
    );

    const data = await response.json();

    console.log('HTTP status:', response.status);
    console.log(JSON.stringify(data, null, 2));

    if (!response.ok || String(data.code) !== '0') {
        process.exitCode = 1;
    }
}

getDevices().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});

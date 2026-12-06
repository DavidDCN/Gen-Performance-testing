import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 30 },  // ramp up to 30 users
    { duration: '20s', target: 30 }, // hold
    { duration: '5s', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],    // under 1% errors
    http_req_duration: ['p(95)<300'],  // 95% of requests under 300 ms
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const res = http.get(`${BASE}/api/search?q=plant`);
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(0.5); // shorter pause = busier users
}
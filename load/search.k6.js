import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 10 }, // ramp up to 10 users
    { duration: '20s', target: 10 }, // hold
    { duration: '5s', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],     // under 1% errors
    http_req_duration: ['p(95)<300'],   // 95% of requests under 300 ms
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:3000';

export default function () {
  const res = http.get(`${BASE}/api/search?q=plant`);
  check(res, { 'status is 200': (r) => r.status === 200 });
  sleep(1);
}
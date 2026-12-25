import http from 'k6/http';
import { check } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 100 },
    { duration: '15s', target: 100 },
    { duration: '5s', target: 0 },
  ],
  thresholds: { http_req_duration: ['p(95)<300'] },
};

export default function () {
  const response = http.get(`${__ENV.BASE_URL || 'http://localhost:3000'}/v1/restaurants/1/menu`);
  check(response, { 'status 200': (result) => result.status === 200 });
}
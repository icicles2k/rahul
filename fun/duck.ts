import { picture } from '../../kit.ts';
export default picture('duck', 'https://random-d.uk/api/v2/random', (data) => data.url);

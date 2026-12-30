import { picture } from '../../kit.ts';
export default picture('cat', 'https://api.thecatapi.com/v1/images/search', (data) => data[0].url);

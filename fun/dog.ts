import { picture } from '../../kit.ts';
export default picture('dog', 'https://dog.ceo/api/breeds/image/random', (data) => data.message);

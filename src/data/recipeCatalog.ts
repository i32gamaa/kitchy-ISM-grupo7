import { RecipeStep } from '../types';

/**
 * Catálogo de recetas base de Kitchy. Sirve para proponer platos según lo que hay en la despensa (sin depender
 * de la IA ni de la red) y como generador de respaldo cuando la IA no está disponible.
 *
 * Reglas de redacción:
 * - Cantidades para 2 personas. Sal, pimienta, agua y un chorrito de aceite NO se listan como ingredientes
 *   (se dan por supuestos y se mencionan en los pasos): si no, casi todas las recetas saldrían con «faltantes».
 * - `match` son los sinónimos con los que se busca el ingrediente en la despensa (ver ingredientMatching.ts).
 * - Unidades como «diente» no se comparan con la despensa (no hay equivalencia fiable).
 */
export interface CatalogIngredient {
  name: string;
  match: string[];
  quantity: number;
  unit: string;
}

export interface CatalogRecipe {
  key: string;
  title: string;
  description: string;
  totalTimeMinutes: number;
  difficulty: 'Fácil' | 'Media' | 'Difícil';
  caloriesKcal: number;
  /** Palabras con las que el usuario puede pedirla («algo ligero», «pasta», «tacos»…). */
  tags: string[];
  ingredients: CatalogIngredient[];
  steps: RecipeStep[];
}

const s = (
  step: number,
  title: string,
  text: string,
  timeSeconds: number,
  tip?: string,
): RecipeStep => ({ step, title, text, timeSeconds, tip });

const POLLO = ['pollo', 'pechuga', 'muslo', 'contramuslo'];
const HUEVO = ['huevo'];
const TOMATE = ['tomate'];
const QUESO = ['queso', 'mozzarella', 'parmesano', 'cheddar', 'emmental'];
const JAMON = ['jamon', 'taquito', 'york', 'serrano'];
const PASTA = [
  'pasta', 'macarron', 'espagueti', 'spaghetti', 'fideo', 'tallarin', 'penne', 'fusilli',
];
const ARROZ = ['arroz'];
const PATATA = ['patata', 'papa'];
const CEBOLLA = ['cebolla'];
const ATUN = ['atun'];
const PAN = ['pan', 'tostada', 'baguette', 'barra'];
const LECHE = ['leche'];
const CARNE = ['carne', 'ternera', 'cerdo', 'lomo', 'filete', 'cordero', 'picada'];
const PESCADO = [
  'pescado', 'merluza', 'salmon', 'bacalao', 'lubina', 'dorada', 'pescadilla', 'lenguado', 'trucha',
];
const ZANAHORIA = ['zanahoria'];

export const RECIPE_CATALOG: CatalogRecipe[] = [
  {
    key: 'pollo-tomate-huevo',
    title: 'Pollo con tomate y huevo',
    description: 'Plato rápido y completo: pollo dorado con salsa de tomate y huevo a la plancha.',
    totalTimeMinutes: 20,
    difficulty: 'Fácil',
    caloriesKcal: 480,
    tags: ['pollo', 'carne', 'rapido', 'proteico', 'sarten'],
    ingredients: [
      { name: 'Pechuga de pollo', match: POLLO, quantity: 400, unit: 'g' },
      { name: 'Tomate', match: TOMATE, quantity: 300, unit: 'g' },
      { name: 'Huevos', match: HUEVO, quantity: 2, unit: 'ud' },
    ],
    steps: [
      s(1, 'Trocear el pollo', 'Corta el pollo en tiras y salpimiéntalo.', 120, 'Tiras finas se hacen antes y quedan más jugosas.'),
      s(2, 'Dorar el pollo', 'Dóralo en una sartén con un chorrito de aceite a fuego medio-alto.', 360, 'No muevas las tiras demasiado: así se doran.'),
      s(3, 'Añadir el tomate', 'Echa el tomate y deja que se reduzca a fuego suave.', 300, 'Prueba la salsa y corrígela de sal.'),
      s(4, 'Huevo a la plancha', 'En otra sartén fríe los huevos y colócalos sobre el pollo.', 180, 'Con la yema líquida se mojan mejor.'),
    ],
  },
  {
    key: 'pollo-ajillo',
    title: 'Salteado de pollo al ajillo',
    description: 'Tiras de pollo doradas con ajo laminado, perejil y un toque de limón.',
    totalTimeMinutes: 15,
    difficulty: 'Fácil',
    caloriesKcal: 410,
    tags: ['pollo', 'carne', 'rapido', 'ligero', 'salteado', 'sarten'],
    ingredients: [
      { name: 'Pechuga de pollo', match: POLLO, quantity: 400, unit: 'g' },
      { name: 'Ajo', match: ['ajo'], quantity: 3, unit: 'diente' },
    ],
    steps: [
      s(1, 'Preparar el pollo', 'Corta el pollo en dados pequeños y sazónalo.', 120),
      s(2, 'Dorar el ajo', 'Lamina el ajo y dóralo en aceite a fuego suave, sin que se queme.', 90, 'Si el ajo se oscurece amarga: retíralo.'),
      s(3, 'Saltear el pollo', 'Sube el fuego, añade el pollo y saltéalo hasta que esté dorado por fuera.', 420),
      s(4, 'Servir', 'Termina con perejil y unas gotas de limón si tienes.', 60),
    ],
  },
  {
    key: 'tortilla-patatas',
    title: 'Tortilla de patatas',
    description: 'La clásica: patatas pochadas con cebolla y huevo bien cuajado.',
    totalTimeMinutes: 35,
    difficulty: 'Media',
    caloriesKcal: 520,
    tags: ['tortilla', 'huevo', 'patata', 'clasico', 'espanol'],
    ingredients: [
      { name: 'Patatas', match: PATATA, quantity: 500, unit: 'g' },
      { name: 'Huevos', match: HUEVO, quantity: 4, unit: 'ud' },
      { name: 'Cebolla', match: CEBOLLA, quantity: 1, unit: 'ud' },
    ],
    steps: [
      s(1, 'Cortar las patatas', 'Pela las patatas y córtalas en láminas finas; pica la cebolla.', 300),
      s(2, 'Pochar', 'Cocina patata y cebolla en abundante aceite a fuego medio hasta que estén tiernas.', 900, 'Que no se frían: tienen que quedar blandas.'),
      s(3, 'Mezclar con el huevo', 'Escurre, mézclalas con los huevos batidos y sal, y deja reposar un par de minutos.', 150),
      s(4, 'Cuajar', 'Cuaja la mezcla en la sartén, dale la vuelta con un plato y cocina el otro lado.', 360, 'Jugosa o bien hecha, tú decides.'),
    ],
  },
  {
    key: 'tortilla-queso',
    title: 'Tortilla cremosa con queso',
    description: 'Tortilla jugosa en 10 minutos con huevos frescos y queso fundido.',
    totalTimeMinutes: 10,
    difficulty: 'Fácil',
    caloriesKcal: 380,
    tags: ['tortilla', 'huevo', 'rapido', 'queso', 'ligero'],
    ingredients: [
      { name: 'Huevos', match: HUEVO, quantity: 4, unit: 'ud' },
      { name: 'Queso', match: QUESO, quantity: 60, unit: 'g' },
    ],
    steps: [
      s(1, 'Batir los huevos', 'Bate los huevos en un cuenco con una pizca de sal.', 90),
      s(2, 'Calentar la sartén', 'Pon la sartén a fuego medio con unas gotas de aceite.', 90, 'Que el aceite no humee.'),
      s(3, 'Cuajar y rellenar', 'Vierte los huevos y añade el queso en el centro.', 180, 'Fuego suave para que no se queme.'),
      s(4, 'Servir', 'Dobla la tortilla y deslízala al plato.', 45),
    ],
  },
  {
    key: 'arroz-cubana',
    title: 'Arroz a la cubana',
    description: 'Arroz blanco con salsa de tomate y huevo frito, el plato de siempre.',
    totalTimeMinutes: 20,
    difficulty: 'Fácil',
    caloriesKcal: 520,
    tags: ['arroz', 'huevo', 'tomate', 'clasico', 'economico'],
    ingredients: [
      { name: 'Arroz', match: ARROZ, quantity: 160, unit: 'g' },
      { name: 'Tomate', match: TOMATE, quantity: 200, unit: 'g' },
      { name: 'Huevos', match: HUEVO, quantity: 2, unit: 'ud' },
    ],
    steps: [
      s(1, 'Hervir el arroz', 'Cuece el arroz en agua con sal durante unos 12 minutos.', 720, 'Escúrrelo bien al terminar.'),
      s(2, 'Calentar el tomate', 'Calienta el tomate a fuego suave.', 240),
      s(3, 'Freír los huevos', 'Fríe los huevos en aceite caliente hasta que los bordes queden crujientes.', 180),
      s(4, 'Montar el plato', 'Coloca el arroz, el tomate y el huevo encima.', 60),
    ],
  },
  {
    key: 'pasta-tomate-queso',
    title: 'Pasta con tomate y queso',
    description: 'Pasta al dente con salsa de tomate y queso fundido por encima.',
    totalTimeMinutes: 15,
    difficulty: 'Fácil',
    caloriesKcal: 490,
    tags: ['pasta', 'italiano', 'rapido', 'tomate', 'queso'],
    ingredients: [
      { name: 'Pasta', match: PASTA, quantity: 200, unit: 'g' },
      { name: 'Tomate', match: TOMATE, quantity: 250, unit: 'g' },
      { name: 'Queso', match: QUESO, quantity: 60, unit: 'g' },
    ],
    steps: [
      s(1, 'Cocer la pasta', 'Hierve la pasta en agua con sal según el tiempo del paquete.', 600, 'Guarda un vaso del agua de cocción.'),
      s(2, 'Calentar la salsa', 'Calienta el tomate en una sartén con un poco de aceite.', 300),
      s(3, 'Mezclar', 'Une la pasta escurrida con la salsa, añadiendo agua de cocción si hace falta.', 90),
      s(4, 'Gratinar', 'Reparte el queso por encima y deja que se funda antes de servir.', 90),
    ],
  },
  {
    key: 'carbonara',
    title: 'Espaguetis a la carbonara rápida',
    description: 'Pasta con huevo, queso y panceta o jamón, cremosa sin nata.',
    totalTimeMinutes: 20,
    difficulty: 'Media',
    caloriesKcal: 610,
    tags: ['pasta', 'italiano', 'cremoso', 'carbonara', 'espagueti'],
    ingredients: [
      { name: 'Espaguetis', match: PASTA, quantity: 200, unit: 'g' },
      { name: 'Huevos', match: HUEVO, quantity: 2, unit: 'ud' },
      { name: 'Panceta o jamón', match: ['bacon', 'panceta', 'beicon', ...JAMON], quantity: 100, unit: 'g' },
      { name: 'Queso rallado', match: QUESO, quantity: 50, unit: 'g' },
    ],
    steps: [
      s(1, 'Cocer la pasta', 'Hierve la pasta en agua con sal.', 600),
      s(2, 'Dorar la panceta', 'Dora la panceta o el jamón en una sartén sin aceite.', 240),
      s(3, 'Preparar la crema', 'Bate los huevos con el queso rallado y pimienta.', 90),
      s(4, 'Unir fuera del fuego', 'Mezcla la pasta con la panceta y, con el fuego apagado, añade la crema removiendo.', 90, 'Fuera del fuego, o el huevo se cuaja en grumos.'),
    ],
  },
  {
    key: 'macarrones-carne',
    title: 'Macarrones con carne y tomate',
    description: 'Macarrones con boloñesa casera de carne picada y tomate.',
    totalTimeMinutes: 30,
    difficulty: 'Fácil',
    caloriesKcal: 640,
    tags: ['pasta', 'carne', 'macarrones', 'italiano', 'familiar'],
    ingredients: [
      { name: 'Macarrones', match: PASTA, quantity: 200, unit: 'g' },
      { name: 'Carne picada', match: CARNE, quantity: 250, unit: 'g' },
      { name: 'Tomate', match: TOMATE, quantity: 300, unit: 'g' },
      { name: 'Cebolla', match: CEBOLLA, quantity: 1, unit: 'ud' },
    ],
    steps: [
      s(1, 'Sofreír la cebolla', 'Pica la cebolla y sofríela en aceite hasta que esté transparente.', 300),
      s(2, 'Dorar la carne', 'Añade la carne picada y dórala deshaciéndola con la cuchara.', 360),
      s(3, 'Añadir el tomate', 'Echa el tomate y cocina a fuego suave.', 600, 'Cuanto más tiempo, más sabor.'),
      s(4, 'Cocer y mezclar', 'Hierve los macarrones, escúrrelos y mézclalos con la salsa.', 600),
    ],
  },
  {
    key: 'arroz-pollo',
    title: 'Arroz con pollo',
    description: 'Arroz meloso con trozos de pollo y tomate, todo en una sartén.',
    totalTimeMinutes: 35,
    difficulty: 'Media',
    caloriesKcal: 560,
    tags: ['arroz', 'pollo', 'carne', 'familiar'],
    ingredients: [
      { name: 'Arroz', match: ARROZ, quantity: 200, unit: 'g' },
      { name: 'Pollo', match: POLLO, quantity: 300, unit: 'g' },
      { name: 'Tomate', match: TOMATE, quantity: 200, unit: 'g' },
    ],
    steps: [
      s(1, 'Dorar el pollo', 'Dora el pollo troceado en una sartén amplia.', 360),
      s(2, 'Sofreír el tomate', 'Añade el tomate y sofríelo unos minutos.', 240),
      s(3, 'Echar el arroz', 'Incorpora el arroz, rehógalo y cubre con el doble de agua caliente.', 120),
      s(4, 'Cocer', 'Cuece a fuego medio unos 18 minutos y deja reposar 5.', 1380, 'No remuevas mientras cuece.'),
    ],
  },
  {
    key: 'ensalada-atun',
    title: 'Ensalada de tomate y atún',
    description: 'Ensalada fresca y ligera con tomate, atún y cebolla.',
    totalTimeMinutes: 10,
    difficulty: 'Fácil',
    caloriesKcal: 260,
    tags: ['ensalada', 'ligero', 'fresco', 'frio', 'atun', 'verano', 'rapido'],
    ingredients: [
      { name: 'Tomate', match: TOMATE, quantity: 2, unit: 'ud' },
      { name: 'Atún', match: ATUN, quantity: 1, unit: 'ud' },
      { name: 'Lechuga', match: ['lechuga', 'canonigo', 'rucula', 'ensalada'], quantity: 1, unit: 'ud' },
    ],
    steps: [
      s(1, 'Lavar y cortar', 'Lava la lechuga y trocéala; corta el tomate en gajos.', 180),
      s(2, 'Montar', 'Pon la lechuga y el tomate en un bol y reparte el atún escurrido.', 90),
      s(3, 'Aliñar', 'Aliña con aceite, sal y un poco de vinagre o limón.', 60, 'Aliña justo antes de comer para que no se ablande.'),
    ],
  },
  {
    key: 'ensalada-pasta',
    title: 'Ensalada de pasta con atún',
    description: 'Pasta fría con tomate y atún: ideal para llevar o para el verano.',
    totalTimeMinutes: 20,
    difficulty: 'Fácil',
    caloriesKcal: 430,
    tags: ['ensalada', 'pasta', 'frio', 'fresco', 'tupper', 'verano'],
    ingredients: [
      { name: 'Pasta', match: PASTA, quantity: 150, unit: 'g' },
      { name: 'Tomate', match: TOMATE, quantity: 2, unit: 'ud' },
      { name: 'Atún', match: ATUN, quantity: 1, unit: 'ud' },
    ],
    steps: [
      s(1, 'Cocer la pasta', 'Hierve la pasta, escúrrela y enfríala bajo el grifo.', 600),
      s(2, 'Cortar', 'Corta el tomate en dados.', 120),
      s(3, 'Mezclar', 'Une la pasta, el tomate y el atún; aliña con aceite y sal.', 90),
    ],
  },
  {
    key: 'revuelto-jamon-queso',
    title: 'Revuelto de jamón y queso',
    description: 'Revuelto cremoso con taquitos de jamón y queso fundido, listo en 10 minutos.',
    totalTimeMinutes: 10,
    difficulty: 'Fácil',
    caloriesKcal: 420,
    tags: ['revuelto', 'huevo', 'rapido', 'jamon', 'queso', 'cena'],
    ingredients: [
      { name: 'Huevos', match: HUEVO, quantity: 4, unit: 'ud' },
      { name: 'Jamón', match: JAMON, quantity: 80, unit: 'g' },
      { name: 'Queso', match: QUESO, quantity: 40, unit: 'g' },
    ],
    steps: [
      s(1, 'Dorar el jamón', 'Saltea el jamón 1-2 minutos en una sartén sin aceite.', 90),
      s(2, 'Añadir el huevo', 'Vierte los huevos batidos y remueve a fuego suave.', 120),
      s(3, 'Fundir el queso', 'Añade el queso troceado y retira cuando esté cremoso.', 60, 'Cuaja fuera del fuego con el calor residual.'),
    ],
  },
  {
    key: 'tostas-jamon-queso',
    title: 'Tostas crujientes de jamón y queso',
    description: 'Rebanadas de pan tostado con jamón y queso gratinado.',
    totalTimeMinutes: 10,
    difficulty: 'Fácil',
    caloriesKcal: 390,
    tags: ['tostas', 'pan', 'rapido', 'jamon', 'queso', 'cena', 'sandwich'],
    ingredients: [
      { name: 'Pan', match: PAN, quantity: 4, unit: 'ud' },
      { name: 'Jamón', match: JAMON, quantity: 100, unit: 'g' },
      { name: 'Queso', match: QUESO, quantity: 80, unit: 'g' },
    ],
    steps: [
      s(1, 'Tostar el pan', 'Tuesta las rebanadas por una cara.', 120),
      s(2, 'Montar', 'Pon el jamón y el queso sobre la cara tostada.', 60),
      s(3, 'Gratinar', 'Gratina en el horno o en la sartén tapada hasta que el queso se funda.', 180),
    ],
  },
  {
    key: 'tacos-jamon-queso',
    title: 'Tacos crujientes de taquitos de jamón y queso fundido',
    description: 'Tacos dorados a la plancha rellenos de jamón y abundante queso fundido.',
    totalTimeMinutes: 12,
    difficulty: 'Fácil',
    caloriesKcal: 460,
    tags: ['tacos', 'taco', 'mexicano', 'quesadilla', 'fajita', 'jamon', 'queso', 'rapido'],
    ingredients: [
      { name: 'Taquitos de jamón', match: JAMON, quantity: 150, unit: 'g' },
      { name: 'Queso', match: QUESO, quantity: 120, unit: 'g' },
      { name: 'Tortillas de trigo o pan fino', match: ['tortilla', 'wrap', 'fajita', ...PAN], quantity: 4, unit: 'ud' },
    ],
    steps: [
      s(1, 'Saltear el jamón', 'Saltea los taquitos de jamón 2 minutos en una sartén sin aceite.', 120, 'No añadas sal: el jamón ya sazona.'),
      s(2, 'Rellenar', 'Reparte el queso sobre las tortillas y coloca encima el jamón caliente.', 90),
      s(3, 'Dorar', 'Dobla los tacos y dóralos 2 minutos por lado hasta que el queso se funda.', 240, 'Presiona con la espátula para sellarlos.'),
      s(4, 'Servir', 'Sirve al momento, con salsa suave si quieres.', 60),
    ],
  },
  {
    key: 'torrijas-saladas',
    title: 'Tostadas francesas',
    description: 'Pan mojado en huevo y leche, dorado en sartén: dulce o salado.',
    totalTimeMinutes: 15,
    difficulty: 'Fácil',
    caloriesKcal: 350,
    tags: ['desayuno', 'dulce', 'merienda', 'pan', 'huevo', 'leche', 'torrija'],
    ingredients: [
      { name: 'Pan', match: PAN, quantity: 4, unit: 'ud' },
      { name: 'Huevos', match: HUEVO, quantity: 2, unit: 'ud' },
      { name: 'Leche', match: LECHE, quantity: 150, unit: 'ml' },
    ],
    steps: [
      s(1, 'Mezclar', 'Bate los huevos con la leche en un plato hondo.', 90),
      s(2, 'Empapar', 'Moja las rebanadas de pan por ambos lados.', 90, 'Que se empapen sin deshacerse.'),
      s(3, 'Dorar', 'Dóralas en una sartén con un poco de mantequilla o aceite hasta que estén doradas.', 360),
    ],
  },
  {
    key: 'pescado-plancha',
    title: 'Pescado a la plancha con limón y ajo',
    description: 'Pescado jugoso a la plancha con un aliño de ajo, perejil y limón.',
    totalTimeMinutes: 15,
    difficulty: 'Fácil',
    caloriesKcal: 280,
    tags: ['pescado', 'plancha', 'ligero', 'saludable', 'rapido'],
    ingredients: [
      { name: 'Pescado', match: PESCADO, quantity: 400, unit: 'g' },
      { name: 'Limón', match: ['limon'], quantity: 1, unit: 'ud' },
      { name: 'Ajo', match: ['ajo'], quantity: 1, unit: 'diente' },
    ],
    steps: [
      s(1, 'Secar y salar', 'Seca el pescado con papel de cocina y sálalo.', 90, 'Seco se dora; húmedo se cuece.'),
      s(2, 'Plancha caliente', 'Calienta la plancha con un hilo de aceite.', 120),
      s(3, 'Cocinar', 'Haz el pescado 3-4 minutos por lado según el grosor.', 480),
      s(4, 'Aliñar', 'Pica el ajo, mézclalo con zumo de limón y riega el pescado.', 60),
    ],
  },
  {
    key: 'crema-verduras',
    title: 'Crema de verduras',
    description: 'Crema suave de patata, zanahoria y cebolla: reconfortante y barata.',
    totalTimeMinutes: 30,
    difficulty: 'Fácil',
    caloriesKcal: 210,
    tags: ['crema', 'sopa', 'caliente', 'cuchara', 'verdura', 'ligero', 'cena'],
    ingredients: [
      { name: 'Patatas', match: PATATA, quantity: 300, unit: 'g' },
      { name: 'Zanahorias', match: ZANAHORIA, quantity: 200, unit: 'g' },
      { name: 'Cebolla', match: CEBOLLA, quantity: 1, unit: 'ud' },
    ],
    steps: [
      s(1, 'Trocear', 'Pela y trocea la patata, la zanahoria y la cebolla.', 300),
      s(2, 'Cocer', 'Cuece las verduras cubiertas de agua con sal 20 minutos.', 1200),
      s(3, 'Triturar', 'Tritura con la batidora, añadiendo agua de cocción hasta la textura deseada.', 120),
      s(4, 'Servir', 'Sirve con un hilo de aceite y pimienta.', 30),
    ],
  },
  {
    key: 'guiso-ternera-patatas',
    title: 'Guiso de ternera con patatas',
    description: 'Guiso tradicional de carne tierna con patatas, zanahoria y cebolla.',
    totalTimeMinutes: 60,
    difficulty: 'Media',
    caloriesKcal: 560,
    tags: ['guiso', 'carne', 'ternera', 'cuchara', 'caliente', 'tradicional'],
    ingredients: [
      { name: 'Carne de ternera', match: CARNE, quantity: 400, unit: 'g' },
      { name: 'Patatas', match: PATATA, quantity: 400, unit: 'g' },
      { name: 'Cebolla', match: CEBOLLA, quantity: 1, unit: 'ud' },
      { name: 'Zanahoria', match: ZANAHORIA, quantity: 1, unit: 'ud' },
    ],
    steps: [
      s(1, 'Sellar la carne', 'Dora la carne troceada en una olla con aceite.', 420),
      s(2, 'Sofreír', 'Añade la cebolla y la zanahoria picadas y sofríe.', 300),
      s(3, 'Cocer', 'Cubre con agua, tapa y cuece a fuego suave.', 2400, 'La carne tiene que quedar tierna.'),
      s(4, 'Añadir la patata', 'Incorpora las patatas troceadas y cuece 15 minutos más.', 900),
    ],
  },
  {
    key: 'batido-platano',
    title: 'Batido de plátano y leche',
    description: 'Batido cremoso de plátano y leche fría, listo en un minuto.',
    totalTimeMinutes: 5,
    difficulty: 'Fácil',
    caloriesKcal: 230,
    tags: ['batido', 'dulce', 'desayuno', 'merienda', 'bebida', 'rapido'],
    ingredients: [
      { name: 'Plátano', match: ['platano', 'banana'], quantity: 2, unit: 'ud' },
      { name: 'Leche', match: LECHE, quantity: 400, unit: 'ml' },
    ],
    steps: [
      s(1, 'Trocear', 'Pela los plátanos y trocéalos.', 60),
      s(2, 'Triturar', 'Tritúralos con la leche fría hasta que quede cremoso.', 60),
      s(3, 'Servir', 'Sirve al momento, con hielo si te apetece.', 30),
    ],
  },
  {
    key: 'yogur-fruta',
    title: 'Yogur con fruta',
    description: 'Desayuno o merienda ligera: yogur con fruta troceada.',
    totalTimeMinutes: 5,
    difficulty: 'Fácil',
    caloriesKcal: 180,
    tags: ['desayuno', 'merienda', 'dulce', 'ligero', 'fruta', 'postre', 'rapido'],
    ingredients: [
      { name: 'Yogur', match: ['yogur', 'yogurt'], quantity: 2, unit: 'ud' },
      { name: 'Fruta', match: ['fruta', 'manzana', 'pera', 'naranja', 'platano', 'fresa', 'kiwi', 'melocoton', 'uva'], quantity: 200, unit: 'g' },
    ],
    steps: [
      s(1, 'Cortar la fruta', 'Lava la fruta y córtala en trozos pequeños.', 120),
      s(2, 'Servir', 'Reparte el yogur en dos cuencos y cubre con la fruta.', 60),
    ],
  },
  {
    key: 'lentejas-estofadas',
    title: 'Lentejas estofadas',
    description: 'Lentejas con verduras: un plato de cuchara saciante y económico.',
    totalTimeMinutes: 40,
    difficulty: 'Fácil',
    caloriesKcal: 430,
    tags: ['legumbres', 'lentejas', 'cuchara', 'caliente', 'economico', 'tradicional'],
    ingredients: [
      { name: 'Lentejas', match: ['lenteja', 'garbanzo', 'alubia', 'judia', 'legumbre'], quantity: 250, unit: 'g' },
      { name: 'Zanahoria', match: ZANAHORIA, quantity: 1, unit: 'ud' },
      { name: 'Cebolla', match: CEBOLLA, quantity: 1, unit: 'ud' },
    ],
    steps: [
      s(1, 'Sofreír', 'Sofríe la cebolla y la zanahoria picadas en aceite.', 300),
      s(2, 'Añadir las lentejas', 'Incorpora las lentejas y cubre con agua.', 120, 'Si son de bote, solo hay que calentarlas.'),
      s(3, 'Cocer', 'Cuece a fuego suave hasta que estén tiernas.', 1800),
      s(4, 'Reposar', 'Deja reposar 5 minutos antes de servir.', 300),
    ],
  },
];

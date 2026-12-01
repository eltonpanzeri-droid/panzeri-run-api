// GERADO por tools/body-art/camadas_converter.py (01/12/2026) a partir do pacote de camadas de Elton. NAO editar a mao.
// require() precisa ser estatico no React Native: por isso a lista inteira fica aqui.
import type { ImageSourcePropType } from 'react-native';
export type LayerSex = 'male' | 'female';
export type LayerView = 'front' | 'back' | 'running';
export const MUSCLE_LAYER_ASSETS: Record<LayerSex, Record<LayerView, Record<string, ImageSourcePropType>>> = {
  male: {
    front: {
      abdominals: require('../../assets/muscle-maps/male/front/abdominals.webp'),
      adductors: require('../../assets/muscle-maps/male/front/adductors.webp'),
      base: require('../../assets/muscle-maps/male/front/base.webp'),
      biceps: require('../../assets/muscle-maps/male/front/biceps.webp'),
      chest: require('../../assets/muscle-maps/male/front/chest.webp'),
      deltoid: require('../../assets/muscle-maps/male/front/deltoid.webp'),
      forearm: require('../../assets/muscle-maps/male/front/forearm.webp'),
      obliques: require('../../assets/muscle-maps/male/front/obliques.webp'),
      rectus_femoris: require('../../assets/muscle-maps/male/front/rectus_femoris.webp'),
      tibialis_anterior: require('../../assets/muscle-maps/male/front/tibialis_anterior.webp'),
      vastus_lateral: require('../../assets/muscle-maps/male/front/vastus_lateral.webp'),
      vastus_medial: require('../../assets/muscle-maps/male/front/vastus_medial.webp'),
    },
    back: {
      base: require('../../assets/muscle-maps/male/back/base.webp'),
      erectors: require('../../assets/muscle-maps/male/back/erectors.webp'),
      gastrocnemius: require('../../assets/muscle-maps/male/back/gastrocnemius.webp'),
      glutes: require('../../assets/muscle-maps/male/back/glutes.webp'),
      hamstrings: require('../../assets/muscle-maps/male/back/hamstrings.webp'),
      latissimus: require('../../assets/muscle-maps/male/back/latissimus.webp'),
      posterior_deltoid: require('../../assets/muscle-maps/male/back/posterior_deltoid.webp'),
      soleus: require('../../assets/muscle-maps/male/back/soleus.webp'),
      trapezius: require('../../assets/muscle-maps/male/back/trapezius.webp'),
      triceps: require('../../assets/muscle-maps/male/back/triceps.webp'),
    },
    running: {
      active: require('../../assets/muscle-maps/male/running/active.webp'),
      base: require('../../assets/muscle-maps/male/running/base.webp'),
    },
  },
  female: {
    front: {
      abdominals: require('../../assets/muscle-maps/female/front/abdominals.webp'),
      adductors: require('../../assets/muscle-maps/female/front/adductors.webp'),
      base: require('../../assets/muscle-maps/female/front/base.webp'),
      biceps: require('../../assets/muscle-maps/female/front/biceps.webp'),
      chest: require('../../assets/muscle-maps/female/front/chest.webp'),
      deltoid: require('../../assets/muscle-maps/female/front/deltoid.webp'),
      forearm: require('../../assets/muscle-maps/female/front/forearm.webp'),
      obliques: require('../../assets/muscle-maps/female/front/obliques.webp'),
      rectus_femoris: require('../../assets/muscle-maps/female/front/rectus_femoris.webp'),
      tibialis_anterior: require('../../assets/muscle-maps/female/front/tibialis_anterior.webp'),
      vastus_lateral: require('../../assets/muscle-maps/female/front/vastus_lateral.webp'),
      vastus_medial: require('../../assets/muscle-maps/female/front/vastus_medial.webp'),
    },
    back: {
      base: require('../../assets/muscle-maps/female/back/base.webp'),
      erectors: require('../../assets/muscle-maps/female/back/erectors.webp'),
      gastrocnemius: require('../../assets/muscle-maps/female/back/gastrocnemius.webp'),
      glutes: require('../../assets/muscle-maps/female/back/glutes.webp'),
      hamstrings: require('../../assets/muscle-maps/female/back/hamstrings.webp'),
      latissimus: require('../../assets/muscle-maps/female/back/latissimus.webp'),
      posterior_deltoid: require('../../assets/muscle-maps/female/back/posterior_deltoid.webp'),
      soleus: require('../../assets/muscle-maps/female/back/soleus.webp'),
      trapezius: require('../../assets/muscle-maps/female/back/trapezius.webp'),
      triceps: require('../../assets/muscle-maps/female/back/triceps.webp'),
    },
    running: {
      active: require('../../assets/muscle-maps/female/running/active.webp'),
      base: require('../../assets/muscle-maps/female/running/base.webp'),
    },
  },
};

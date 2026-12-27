export const toJSONOptions = {
  transform(doc, ret) {
    const { _id, __v, ...rest } = ret;
    return { id: _id.toString(), ...rest };
  },
};
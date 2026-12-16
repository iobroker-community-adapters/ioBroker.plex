import type { Library, SetNode } from './library';

/**
 * Write `<prefix>.Metadata.viewOffset` with the definition of `playing.metadata.viewoffset`.
 *
 * `Library.set()` creates the object only while the state is not cached yet. Installations that
 * already have the state without object (#736) get it into the cache on start (getStates loop),
 * so the object is created here once per player and run - `extendObject` keeps an existing one.
 *
 * @param library - adapter library
 * @param ensured - player prefixes whose object was already made sure of in this run
 * @param prefix - player prefix, e.g. `_playing.<title>-<uuid>`
 * @param value - position in milliseconds
 */
export async function setViewOffset(
    library: Library,
    ensured: Set<string>,
    prefix: string,
    value: number,
): Promise<void> {
    const nodeDef = library.getNode('playing.metadata.viewOffset', true);
    const node: SetNode = {
        node: `${prefix}.Metadata.viewOffset`,
        type: nodeDef.type,
        role: nodeDef.role,
        description: nodeDef.description,
    };
    if (!ensured.has(prefix)) {
        // without a cache entry set() creates the object itself
        if (library._STATES[node.node] !== undefined) {
            await library._createNode(node);
        }
        ensured.add(prefix);
    }
    await library.set(node, value);
}
